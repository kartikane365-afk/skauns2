import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  writeBatch,
} from 'firebase/firestore';
import { products as defaultProducts } from '../data/products';
import type { Product } from '../data/products';
import type { OrderDispatchData } from '../services/adminDispatcher';
import { dbGet, dbSet, dbDelete } from '../utils/storeDb';
import { firebaseDb, isFirebaseConfigured } from '../lib/firebase';
import {
  buildFirestoreProductPayload,
  deriveSectionOrdersFromCloudProducts,
  isBrowserOnline,
  isFirestoreUnavailableError,
  mergeCloudProducts,
  type CloudProductRecord,
} from '../utils/firestoreResilience';
import { sortCategoriesByCanonicalOrder } from '../utils/categoryHelper';
import { useAuth } from './AuthContext';
import {
  DEFAULT_TRENDING_PRODUCT_IDS,
  normalizeTrendingIds,
  resolveTrendingProducts,
  toggleTrendingProduct,
  moveTrendingProduct,
  reorderTrendingProductToIndex,
  type MoveDirection,
} from '../utils/trendingHelper';
import {
  type SectionProductOrders,
  normalizeSectionOrderIds,
  normalizeSectionOrdersMap,
  getOrderedCategoryProducts,
  setSectionFirstProduct,
  moveSectionProduct,
  reorderSectionProductToIndex,
  clearSectionOrder,
} from '../utils/sectionOrderHelper';

export interface CategoryConfig {
  id: string;
  name: string;
  navLabel: string;
  subtitle: string;
  sectionSubtitle: string;
  watermark: string;
  gsm: string;
  defaultPrice: number;
  orderIndex?: number;
}

export interface SectionBannerConfig {
  id: string;
  categoryId: string;
  title: string;
  categoryName: string;
  gsm: string;
  coolLine: string;
  image: string;
  objectPosition: string;
  theme?: 'dark' | 'light';
  ctaLink?: string;
  featuredProductId?: string;
  featuredProductName?: string;
  orderIndex?: number;
}

export interface HeroSlideConfig {
  id: string;
  image: string;
  alt: string;
  objectPosition: string;
  watermark: string;
  category: string;
  tagline: string;
  theme: 'dark' | 'light';
  headlineLine1: string;
  headlineLine2: string;
  headlineStyle?: 'boxy' | 'armor' | 'avant';
  ctaText: string;
  ctaLink: string;
  badgeTitle: string;
  badgeSubtitle: string;
  label: string;
  orderIndex?: number;
}

export type OrderStatus = 'Pending Verification' | 'Verified & Dispatched' | 'Delivered' | 'Cancelled';

export interface OrderRecord extends OrderDispatchData {
  userId?: string;
  status: OrderStatus;
}

export const DEFAULT_CATEGORIES: CategoryConfig[] = [
  {
    id: 'Waffles',
    name: 'Waffle Knit',
    navLabel: 'Shop Waffle',
    subtitle: '240 GSM Cotton Blend Knit',
    sectionSubtitle: '240 GSM Cotton Blend Knit',
    watermark: 'WAFFLE',
    gsm: '240 GSM',
    defaultPrice: 1299,
    orderIndex: 0,
  },
  {
    id: 'Distressed Boxy Hoodie',
    name: 'Distressed Boxy Hoodie',
    navLabel: 'Shop Distressed',
    subtitle: 'Heavyweight Distressed Boxy Cut',
    sectionSubtitle: 'Distressed Boxy Heavyweight',
    watermark: 'DISTRESSED',
    gsm: '360 GSM',
    defaultPrice: 1499,
    orderIndex: 1,
  },
  {
    id: 'Hoodies',
    name: 'Heavyweight Hoodies',
    navLabel: 'Shop Hoodie',
    subtitle: 'Pure Cotton 360 GSM Hoodies',
    sectionSubtitle: 'Pure Cotton 360 GSM Heavyweight',
    watermark: 'HOODIES',
    gsm: '360 GSM',
    defaultPrice: 1499,
    orderIndex: 2,
  },
  {
    id: 'Joggers',
    name: 'Wide-Leg Joggers',
    navLabel: 'Shop Joggers',
    subtitle: '360 GSM Heavyweight Wide-Leg Fleece',
    sectionSubtitle: '360 GSM Heavyweight Wide-Leg Fleece',
    watermark: 'JOGGERS',
    gsm: '360 GSM',
    defaultPrice: 1399,
    orderIndex: 3,
  },
  {
    id: 'Tees',
    name: 'Heavyweight Tees',
    navLabel: 'Shop Boxy',
    subtitle: '240 GSM Heavyweight Tees',
    sectionSubtitle: 'Heavyweight Box Fit',
    watermark: 'HEAVY TEES',
    gsm: '240 GSM',
    defaultPrice: 1099,
    orderIndex: 4,
  },
];

export const DEFAULT_SECTION_BANNERS: SectionBannerConfig[] = [
  {
    id: 'banner-waffles',
    categoryId: 'Waffles',
    title: 'WAFFLE',
    categoryName: 'Cotton Blend Knit',
    gsm: '240 GSM',
    coolLine: '240 GSM cotton blend knit waffle fabric. Elongated slouch contour for architectural streetwear layering.',
    image: '/banners/campaign/campaign-waffle-acidstreak.png',
    objectPosition: 'object-[center_36%]',
    theme: 'dark',
    ctaLink: '/collection?category=Waffles',
    featuredProductId: 'waffle-sk-acid-streak-charcoal',
    featuredProductName: 'Shadow Streak Acid Wash SK Waffle',
    orderIndex: 0,
  },
  {
    id: 'banner-distressed',
    categoryId: 'Distressed Boxy Hoodie',
    title: 'DISTRESSED',
    categoryName: 'Distressed Boxy Cut',
    gsm: '360 GSM',
    coolLine: 'Acid-washed charcoal heavyweight fleece with raw distressed hems and gothic skull-dagger back artwork.',
    image: '/banners/campaign/campaign-distressed-faith.png',
    objectPosition: 'object-[center_42%]',
    theme: 'dark',
    ctaLink: '/collection?category=Distressed%20Boxy%20Hoodie',
    featuredProductId: 'distressed-faith-sons-skull-hoodie',
    featuredProductName: 'Faith & Sons Distressed Hoodie',
    orderIndex: 1,
  },
  {
    id: 'banner-hoodies',
    categoryId: 'Hoodies',
    title: 'HOODIE',
    categoryName: 'Pure Cotton Heavyweight',
    gsm: '360 GSM',
    coolLine: '360 GSM pure cotton heavyweight fleece. Structural double-layer hood, raw aggressive silhouette.',
    image: '/banners/banner-hoodie.png',
    objectPosition: 'object-[center_30%]',
    theme: 'light',
    ctaLink: '/collection?category=Hoodies',
    orderIndex: 2,
  },
  {
    id: 'banner-joggers',
    categoryId: 'Joggers',
    title: 'JOGGERS',
    categoryName: 'Wide-Leg Heavyweight Fleece',
    gsm: '360 GSM',
    coolLine: 'Heavyweight 360 GSM wide-leg drape with full-leg cybersigil dragon and cathedral spire artwork.',
    image: '/banners/campaign/campaign-jogger-dragon.png',
    objectPosition: 'object-[center_52%]',
    theme: 'dark',
    ctaLink: '/collection?category=Joggers',
    featuredProductId: 'jogger-cyber-dragon-heather-grey',
    featuredProductName: 'Cybersigil Dragon Wide-Leg Jogger',
    orderIndex: 3,
  },
  {
    id: 'banner-tees',
    categoryId: 'Tees',
    title: 'BOXY',
    categoryName: 'Heavyweight Tees',
    gsm: '240 GSM',
    coolLine: 'Pre-shrunk 240 GSM combed cotton. Dropped shoulder architecture — built for longevity, zero apologies.',
    image: '/banners/banner-boxy.png',
    objectPosition: 'object-[center_32%]',
    theme: 'light',
    ctaLink: '/collection?category=Tees',
    orderIndex: 4,
  },
];

export const DEFAULT_HERO_SLIDES: HeroSlideConfig[] = [
  {
    id: 'hero-1',
    image: '/banners/campaign/campaign-jogger-cathedral.png',
    alt: 'SKAUNS Cathedral Spire Twin-Leg Wide-Leg Jogger Campaign',
    objectPosition: 'object-[center_28%]',
    watermark: 'CATHEDRAL',
    category: 'SS26 Campaign · 01',
    tagline: 'Cathedral Spire Twin-Leg Wide-Leg Jogger',
    theme: 'light',
    headlineLine1: 'CATHEDRAL',
    headlineLine2: 'SPIRE',
    headlineStyle: 'armor',
    ctaText: 'Shop This Jogger',
    ctaLink: '/product/jogger-cathedral-spire-twin',
    badgeTitle: '360 GSM Wide-Leg Fleece',
    badgeSubtitle: 'Direct Piece · 01',
    label: '01 · CATHEDRAL',
    orderIndex: 0,
  },
  {
    id: 'hero-2',
    image: '/banners/campaign/campaign-waffle-ribcage.png',
    alt: 'SKAUNS Cyber Ribcage Thorn Sigil Knit Waffle Campaign',
    objectPosition: 'object-[center_35%]',
    watermark: 'CYBERSIGIL',
    category: 'Featured Piece · 02',
    tagline: 'Cyber Ribcage Thorn Sigil Knit Waffle',
    theme: 'dark',
    headlineLine1: 'CYBER',
    headlineLine2: 'RIBCAGE',
    headlineStyle: 'avant',
    ctaText: 'Shop This Waffle',
    ctaLink: '/product/waffle-cyber-ribcage-spine',
    badgeTitle: '240 GSM Thorn Sigil Knit',
    badgeSubtitle: 'Direct Piece · 02',
    label: '02 · RIBCAGE',
    orderIndex: 1,
  },
  {
    id: 'hero-3',
    image: '/banners/campaign/campaign-waffle-arachnid.png',
    alt: 'SKAUNS Arachnid Fang Knit Waffle Tokyo Skyline Campaign',
    objectPosition: 'object-[center_35%]',
    watermark: 'ARACHNID',
    category: 'Featured Piece · 03',
    tagline: 'Arachnid Fang Knit Waffle',
    theme: 'dark',
    headlineLine1: 'ARACHNID',
    headlineLine2: 'FANG',
    headlineStyle: 'boxy',
    ctaText: 'Shop This Waffle',
    ctaLink: '/product/waffle-arachnid-fang-black',
    badgeTitle: '240 GSM Cotton Blend',
    badgeSubtitle: 'Tokyo Skyline · 03',
    label: '03 · ARACHNID',
    orderIndex: 2,
  },
  {
    id: 'hero-4',
    image: '/banners/campaign/campaign-waffle-indigo.png',
    alt: 'SKAUNS Midnight Indigo Ombre SK Waffle RX-7 Campaign',
    objectPosition: 'object-[center_34%]',
    watermark: 'INDIGO',
    category: 'Featured Piece · 04',
    tagline: 'Midnight Indigo Ombré SK Waffle',
    theme: 'dark',
    headlineLine1: 'MIDNIGHT',
    headlineLine2: 'INDIGO',
    headlineStyle: 'boxy',
    ctaText: 'Shop This Waffle',
    ctaLink: '/product/waffle-sk-indigo-ombre',
    badgeTitle: 'Washed Indigo 240 GSM',
    badgeSubtitle: 'RX-7 Midnight · 04',
    label: '04 · INDIGO',
    orderIndex: 3,
  },
  {
    id: 'hero-5',
    image: '/banners/campaign/campaign-jogger-tribal.png',
    alt: 'SKAUNS White Tribal Fang Wide-Leg Jogger Yokohama Campaign',
    objectPosition: 'object-[center_42%]',
    watermark: 'TRIBAL FANG',
    category: 'Featured Piece · 05',
    tagline: 'White Tribal Fang Wide-Leg Jogger',
    theme: 'dark',
    headlineLine1: 'TRIBAL',
    headlineLine2: 'FANG',
    headlineStyle: 'armor',
    ctaText: 'Shop This Jogger',
    ctaLink: '/product/jogger-tribal-fang-black',
    badgeTitle: '360 GSM Heavyweight Fleece',
    badgeSubtitle: 'Yokohama Deck · 05',
    label: '05 · TRIBAL',
    orderIndex: 4,
  },
  {
    id: 'hero-6',
    image: '/banners/campaign/campaign-waffle-noir.png',
    alt: 'SKAUNS Noir Essential SK Monogram Waffle Midnight Coupe Campaign',
    objectPosition: 'object-[center_34%]',
    watermark: 'NOIR SK',
    category: 'Featured Piece · 06',
    tagline: 'Noir Essential SK Monogram Waffle',
    theme: 'dark',
    headlineLine1: 'NOIR',
    headlineLine2: 'ESSENTIAL',
    headlineStyle: 'boxy',
    ctaText: 'Shop This Waffle',
    ctaLink: '/product/waffle-sk-noir-essential',
    badgeTitle: 'Pitch Black 240 GSM Knit',
    badgeSubtitle: 'Midnight Coupe · 06',
    label: '06 · NOIR SK',
    orderIndex: 5,
  },
  {
    id: 'hero-7',
    image: '/banners/campaign/campaign-waffle-wraith.png',
    alt: 'SKAUNS Winged Wraith Web-Thorn Waffle Dusk Crossing Campaign',
    objectPosition: 'object-[center_34%]',
    watermark: 'WRAITH',
    category: 'Featured Piece · 07',
    tagline: 'Winged Wraith Web-Thorn Waffle',
    theme: 'dark',
    headlineLine1: 'WINGED',
    headlineLine2: 'WRAITH',
    headlineStyle: 'avant',
    ctaText: 'Shop This Waffle',
    ctaLink: '/product/waffle-winged-wraith-web',
    badgeTitle: 'Web-Thorn 240 GSM Knit',
    badgeSubtitle: 'Dusk Crossing · 07',
    label: '07 · WRAITH',
    orderIndex: 6,
  },
  {
    id: 'hero-8',
    image: '/banners/campaign/campaign-waffle-acidstreak.png',
    alt: 'SKAUNS Shadow Streak Acid Wash SK Waffle Engine Bay Campaign',
    objectPosition: 'object-[center_36%]',
    watermark: 'ACID STREAK',
    category: 'Featured Piece · 08',
    tagline: 'Shadow Streak Acid Wash SK Waffle',
    theme: 'dark',
    headlineLine1: 'SHADOW',
    headlineLine2: 'STREAK',
    headlineStyle: 'boxy',
    ctaText: 'Shop This Waffle',
    ctaLink: '/product/waffle-sk-acid-streak-charcoal',
    badgeTitle: 'Acid Charcoal 240 GSM',
    badgeSubtitle: 'M3 Engine Bay · 08',
    label: '08 · STREAK',
    orderIndex: 7,
  },
  {
    id: 'hero-9',
    image: '/banners/campaign/campaign-jogger-dragon.png',
    alt: 'SKAUNS Cybersigil Dragon Wide-Leg Jogger Stairwell Campaign',
    objectPosition: 'object-[center_45%]',
    watermark: 'DRAGON',
    category: 'Featured Piece · 09',
    tagline: 'Cybersigil Dragon Wide-Leg Jogger',
    theme: 'dark',
    headlineLine1: 'CYBERSIGIL',
    headlineLine2: 'DRAGON',
    headlineStyle: 'armor',
    ctaText: 'Shop This Jogger',
    ctaLink: '/product/jogger-cyber-dragon-heather-grey',
    badgeTitle: 'Heather Grey 360 GSM',
    badgeSubtitle: 'Stairwell Nocturne · 09',
    label: '09 · DRAGON',
    orderIndex: 8,
  },
  {
    id: 'hero-10',
    image: '/banners/campaign/campaign-waffle-duo.png',
    alt: 'SKAUNS Tokyo Midnight Waffle Knit Duo Campaign',
    objectPosition: 'object-[center_35%]',
    watermark: 'WAFFLE KNIT',
    category: 'SS26 Campaign · 10',
    tagline: '240 GSM Cotton Blend Knit',
    theme: 'dark',
    headlineLine1: 'WAFFLE',
    headlineLine2: 'NOCTURNE',
    headlineStyle: 'boxy',
    ctaText: 'Explore Waffle Knit',
    ctaLink: '/collection?category=Waffles',
    badgeTitle: '240 GSM Knit Waffles',
    badgeSubtitle: 'Tokyo Editorial · 10',
    label: '10 · WAFFLE DUO',
    orderIndex: 9,
  },
  {
    id: 'hero-11',
    image: '/banners/campaign/campaign-distressed-faith.png',
    alt: 'SKAUNS Faith & Sons Skull Dagger Distressed Boxy Hoodie Campaign',
    objectPosition: 'object-[center_32%]',
    watermark: 'DISTRESSED',
    category: 'Featured Piece · 11',
    tagline: 'Faith & Sons Skull Dagger Distressed Hoodie',
    theme: 'dark',
    headlineLine1: 'FAITH &',
    headlineLine2: 'SONS',
    headlineStyle: 'avant',
    ctaText: 'Shop Distressed Hoodie',
    ctaLink: '/product/distressed-faith-sons-skull-hoodie',
    badgeTitle: 'Acid-Wash 360 GSM Cut',
    badgeSubtitle: 'Direct Piece · 11',
    label: '11 · DISTRESSED',
    orderIndex: 10,
  },
];

interface StoreContextType {
  products: Product[];
  categories: CategoryConfig[];
  sectionBanners: SectionBannerConfig[];
  heroSlides: HeroSlideConfig[];
  trendingIds: string[];
  trendingProducts: Product[];
  trendingCloudStatus: 'synced' | 'local' | 'rules-pending';
  sectionOrders: SectionProductOrders;
  sectionOrdersCloudStatus: 'synced' | 'local' | 'rules-pending';
  orders: OrderRecord[];
  isHydrated: boolean;
  isCloudSynced: boolean;

  addProduct: (product: Omit<Product, 'id'> & { id?: string }) => Product;
  updateProduct: (id: string, updates: Partial<Product>) => Promise<{ success: boolean; error?: string }>;
  deleteProduct: (id: string) => Promise<void>;

  addCategory: (cat: CategoryConfig) => void;
  updateCategory: (id: string, updates: Partial<CategoryConfig>) => void;
  deleteCategory: (id: string) => void;

  addSectionBanner: (banner: Omit<SectionBannerConfig, 'id'> & { id?: string }) => void;
  updateSectionBanner: (id: string, updates: Partial<SectionBannerConfig>) => void;
  deleteSectionBanner: (id: string) => void;

  addHeroSlide: (slide: Omit<HeroSlideConfig, 'id'> & { id?: string }) => void;
  updateHeroSlide: (id: string, updates: Partial<HeroSlideConfig>) => void;
  deleteHeroSlide: (id: string) => void;
  moveHeroSlide: (id: string, direction: 'up' | 'down') => void;

  setTrendingOrder: (ids: string[]) => Promise<{ success: boolean; cloudSynced: boolean; error?: string }>;
  toggleTrendingItem: (productId: string) => Promise<{ success: boolean; cloudSynced: boolean; error?: string }>;
  moveTrendingItem: (
    productId: string,
    direction: MoveDirection
  ) => Promise<{ success: boolean; cloudSynced: boolean; error?: string }>;
  reorderTrendingItem: (
    productId: string,
    targetIndex: number
  ) => Promise<{ success: boolean; cloudSynced: boolean; error?: string }>;
  resetTrendingDefaults: () => Promise<{ success: boolean; cloudSynced: boolean; error?: string }>;

  getSectionProducts: (categoryId: string) => Product[];
  setSectionFirstItem: (
    categoryId: string,
    productId: string
  ) => Promise<{ success: boolean; cloudSynced: boolean; error?: string }>;
  setSectionOrder: (
    categoryId: string,
    orderedIds: string[]
  ) => Promise<{ success: boolean; cloudSynced: boolean; error?: string }>;
  moveSectionItem: (
    categoryId: string,
    productId: string,
    direction: MoveDirection
  ) => Promise<{ success: boolean; cloudSynced: boolean; error?: string }>;
  reorderSectionItem: (
    categoryId: string,
    productId: string,
    targetIndex: number
  ) => Promise<{ success: boolean; cloudSynced: boolean; error?: string }>;
  resetSectionOrder: (
    categoryId: string
  ) => Promise<{ success: boolean; cloudSynced: boolean; error?: string }>;

  recordOrder: (order: OrderDispatchData) => OrderRecord;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  deleteOrder: (orderId: string) => void;

  syncDefaultsToCloud: () => Promise<void>;
  resetStoreToDefaults: () => Promise<void>;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

const DB_KEYS = {
  products: 'store_products_v1',
  categories: 'store_categories_v1',
  sectionBanners: 'store_section_banners_v2',
  heroSlides: 'store_hero_slides_v4',
  trending: 'store_trending_v1',
  sectionOrders: 'store_section_orders_v1',
  orders: 'store_orders_v1',
};

const FS_COLS = {
  products: 'store_products',
  categories: 'store_categories',
  banners: 'store_banners',
  heroSlides: 'store_hero_slides',
  trending: 'store_trending',
  sectionOrders: 'store_section_orders',
  orders: 'store_orders',
};

const TRENDING_LOCAL_KEY = 'skauns_trending_ids_v1';
const SECTION_ORDERS_LOCAL_KEY = 'skauns_section_orders_v1';
const DELETED_PRODUCTS_KEY = 'skauns_deleted_products_v1';
const DELETED_CATEGORIES_KEY = 'skauns_deleted_categories_v1';

function readLocalTrendingIds(): string[] | null {
  try {
    const raw = localStorage.getItem(TRENDING_LOCAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return normalizeTrendingIds(parsed);
  } catch {
    // Ignore
  }
  return null;
}

function saveLocalTrendingIds(ids: string[]) {
  try {
    localStorage.setItem(TRENDING_LOCAL_KEY, JSON.stringify(ids));
  } catch {
    // Ignore
  }
}

function readLocalSectionOrders(): SectionProductOrders | null {
  try {
    const raw = localStorage.getItem(SECTION_ORDERS_LOCAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return normalizeSectionOrdersMap(parsed);
  } catch {
    // Ignore
  }
  return null;
}

function saveLocalSectionOrders(ordersMap: SectionProductOrders) {
  try {
    localStorage.setItem(SECTION_ORDERS_LOCAL_KEY, JSON.stringify(ordersMap));
  } catch {
    // Ignore
  }
}

function getLocalDeletedIds(): Set<string> {
  try {
    const raw = localStorage.getItem(DELETED_PRODUCTS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return new Set(arr);
    }
  } catch {
    // Ignore
  }
  return new Set();
}

function saveLocalDeletedIds(ids: Set<string>) {
  try {
    localStorage.setItem(DELETED_PRODUCTS_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore
  }
}

function getLocalDeletedCategoryIds(): Set<string> {
  try {
    const raw = localStorage.getItem(DELETED_CATEGORIES_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return new Set(arr);
    }
  } catch {
    // Ignore
  }
  return new Set();
}

function saveLocalDeletedCategoryIds(ids: Set<string>) {
  try {
    localStorage.setItem(DELETED_CATEGORIES_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore
  }
}

function mergeDefaultCategories(cloudOrSaved: CategoryConfig[]): CategoryConfig[] {
  const deletedCats = getLocalDeletedCategoryIds();
  const map = new Map<string, CategoryConfig>();
  cloudOrSaved.forEach((c) => {
    if (!deletedCats.has(c.id)) {
      map.set(c.id, c);
    }
  });
  DEFAULT_CATEGORIES.forEach((defCat) => {
    if (!deletedCats.has(defCat.id) && !map.has(defCat.id)) {
      map.set(defCat.id, defCat);
    }
  });
  return sortCategoriesByCanonicalOrder(Array.from(map.values()));
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { user, isAdmin } = useAuth();
  const [products, setProducts] = useState<Product[]>(() => {
    const deleted = getLocalDeletedIds();
    return defaultProducts.filter((p) => !deleted.has(p.id));
  });
  const [categories, setCategories] = useState<CategoryConfig[]>(DEFAULT_CATEGORIES);
  const [sectionBanners, setSectionBanners] = useState<SectionBannerConfig[]>(DEFAULT_SECTION_BANNERS);
  const [heroSlides, setHeroSlides] = useState<HeroSlideConfig[]>(DEFAULT_HERO_SLIDES);
  const [trendingIds, setTrendingIds] = useState<string[]>(() => {
    return readLocalTrendingIds() ?? DEFAULT_TRENDING_PRODUCT_IDS;
  });
  const [trendingCloudStatus, setTrendingCloudStatus] = useState<'synced' | 'local' | 'rules-pending'>(
    isFirebaseConfigured ? 'synced' : 'local'
  );
  const [sectionOrders, setSectionOrders] = useState<SectionProductOrders>(() => {
    return readLocalSectionOrders() ?? {};
  });
  const [sectionOrdersCloudStatus, setSectionOrdersCloudStatus] = useState<'synced' | 'local' | 'rules-pending'>(
    isFirebaseConfigured ? 'synced' : 'local'
  );
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);

  // Track which Firestore collections already have docs on the server
  const cloudHasDocs = useRef({
    products: false,
    categories: false,
    banners: false,
    heroSlides: false,
  });

  // ── 1. HYDRATE PUBLIC STOREFRONT (Instant IndexedDB cache + bounded one-shot Cloud Firestore sync) ──
  useEffect(() => {
    let active = true;

    const hydrateLocalCache = async () => {
      const [
        savedProducts,
        savedCategories,
        savedBanners,
        savedHero,
        savedTrending,
        savedSectionOrders,
        savedOrders,
      ] = await Promise.all([
        dbGet<Product[]>(DB_KEYS.products),
        dbGet<CategoryConfig[]>(DB_KEYS.categories),
        dbGet<SectionBannerConfig[]>(DB_KEYS.sectionBanners),
        dbGet<HeroSlideConfig[]>(DB_KEYS.heroSlides),
        dbGet<string[]>(DB_KEYS.trending),
        dbGet<SectionProductOrders>(DB_KEYS.sectionOrders),
        dbGet<OrderRecord[]>(DB_KEYS.orders),
      ]);
      if (!active) return;

      const deletedIds = getLocalDeletedIds();
      if (savedProducts && Array.isArray(savedProducts) && savedProducts.length > 0) {
        const migrated = savedProducts.map((p) => ({
          ...p,
          image: p.image.replace(/\.jfif$/i, '.jpeg'),
          images: (p.images || []).map((img) => img.replace(/\.jfif$/i, '.jpeg')),
        }));
        const merged = mergeCloudProducts(defaultProducts, migrated, deletedIds);
        saveLocalDeletedIds(merged.deletedIds);
        setProducts(merged.products);
      } else {
        setProducts(defaultProducts.filter((p) => !deletedIds.has(p.id)));
      }

      if (savedCategories && Array.isArray(savedCategories) && savedCategories.length > 0) {
        setCategories(mergeDefaultCategories(savedCategories));
      } else {
        setCategories(mergeDefaultCategories([]));
      }

      if (savedBanners && Array.isArray(savedBanners) && savedBanners.length > 0) {
        setSectionBanners(savedBanners);
      }
      if (savedHero && Array.isArray(savedHero) && savedHero.length > 0) {
        setHeroSlides(savedHero);
      }
      if (Array.isArray(savedTrending)) {
        const normalized = normalizeTrendingIds(savedTrending);
        setTrendingIds(normalized);
        saveLocalTrendingIds(normalized);
      }
      if (savedSectionOrders && typeof savedSectionOrders === 'object') {
        const normalizedMap = normalizeSectionOrdersMap(savedSectionOrders);
        setSectionOrders(normalizedMap);
        saveLocalSectionOrders(normalizedMap);
      }
      if (!isFirebaseConfigured && savedOrders && Array.isArray(savedOrders)) {
        setOrders(savedOrders);
      }
      setIsHydrated(true);
    };

    const syncPublicCatalogFromCloud = async () => {
      if (!isFirebaseConfigured || !firebaseDb || !isBrowserOnline()) return;
      const db = firebaseDb;

      const [
        productsRes,
        categoriesRes,
        bannersRes,
        heroRes,
        trendingRes,
        sectionOrdersRes,
      ] = await Promise.allSettled([
        getDocs(query(collection(db, FS_COLS.products), limit(250))),
        getDocs(query(collection(db, FS_COLS.categories), limit(50))),
        getDocs(query(collection(db, FS_COLS.banners), limit(50))),
        getDocs(query(collection(db, FS_COLS.heroSlides), limit(30))),
        getDoc(doc(db, FS_COLS.trending, 'featured')),
        getDocs(query(collection(db, FS_COLS.sectionOrders), limit(50))),
      ]);

      if (!active) return;

      let derivedOrdersFromProducts: SectionProductOrders = {};

      if (productsRes.status === 'fulfilled') {
        const snap = productsRes.value;
        const deletedIds = getLocalDeletedIds();
        if (snap.empty) {
          cloudHasDocs.current.products = false;
          setProducts(defaultProducts.filter((p) => !deletedIds.has(p.id)));
        } else {
          cloudHasDocs.current.products = true;
          const cloudDocs = snap.docs.map((d) => d.data() as CloudProductRecord);
          const merged = mergeCloudProducts(defaultProducts, cloudDocs, deletedIds);
          saveLocalDeletedIds(merged.deletedIds);
          setProducts(merged.products);
          void dbSet(DB_KEYS.products, merged.products);
          derivedOrdersFromProducts = deriveSectionOrdersFromCloudProducts(cloudDocs, merged.products);
        }
      }

      if (categoriesRes.status === 'fulfilled') {
        const snap = categoriesRes.value;
        if (snap.empty) {
          cloudHasDocs.current.categories = false;
          setCategories(mergeDefaultCategories([]));
        } else {
          cloudHasDocs.current.categories = true;
          const list = snap.docs
            .map((d) => d.data() as CategoryConfig)
            .sort((a, b) => (a.orderIndex ?? 999) - (b.orderIndex ?? 999));
          const merged = mergeDefaultCategories(list);
          setCategories(merged);
          void dbSet(DB_KEYS.categories, merged);
        }
      }

      if (bannersRes.status === 'fulfilled') {
        const snap = bannersRes.value;
        if (snap.empty) {
          cloudHasDocs.current.banners = false;
          setSectionBanners(DEFAULT_SECTION_BANNERS);
        } else {
          cloudHasDocs.current.banners = true;
          const list = snap.docs
            .map((d) => d.data() as SectionBannerConfig)
            .sort((a, b) => (a.orderIndex ?? 999) - (b.orderIndex ?? 999));
          setSectionBanners(list);
          void dbSet(DB_KEYS.sectionBanners, list);
        }
      }

      if (heroRes.status === 'fulfilled') {
        const snap = heroRes.value;
        if (snap.empty) {
          cloudHasDocs.current.heroSlides = false;
          setHeroSlides(DEFAULT_HERO_SLIDES);
        } else {
          cloudHasDocs.current.heroSlides = true;
          const list = snap.docs
            .map((d) => d.data() as HeroSlideConfig)
            .sort((a, b) => (a.orderIndex ?? 999) - (b.orderIndex ?? 999));
          setHeroSlides(list);
          void dbSet(DB_KEYS.heroSlides, list);
        }
      }

      if (trendingRes.status === 'fulfilled') {
        const snap = trendingRes.value;
        if (snap.exists()) {
          const data = snap.data() as { productIds?: unknown };
          if (Array.isArray(data?.productIds)) {
            const normalized = normalizeTrendingIds(data.productIds);
            setTrendingIds(normalized);
            saveLocalTrendingIds(normalized);
            void dbSet(DB_KEYS.trending, normalized);
            setTrendingCloudStatus('synced');
          }
        } else {
          const localOverride = readLocalTrendingIds();
          if (localOverride) setTrendingIds(localOverride);
        }
      } else {
        const code = (trendingRes.reason as { code?: string })?.code;
        if (code === 'permission-denied') {
          setTrendingCloudStatus('rules-pending');
        }
        const localOverride = readLocalTrendingIds();
        if (localOverride) setTrendingIds(localOverride);
      }

      if (sectionOrdersRes.status === 'fulfilled') {
        const snap = sectionOrdersRes.value;
        if (snap.empty) {
          if (Object.keys(derivedOrdersFromProducts).length > 0) {
            setSectionOrders(derivedOrdersFromProducts);
            saveLocalSectionOrders(derivedOrdersFromProducts);
            void dbSet(DB_KEYS.sectionOrders, derivedOrdersFromProducts);
          } else {
            const localOverride = readLocalSectionOrders();
            if (localOverride) setSectionOrders(localOverride);
          }
          setSectionOrdersCloudStatus('synced');
        } else {
          const cloudMap: SectionProductOrders = { ...derivedOrdersFromProducts };
          snap.docs.forEach((docSnap) => {
            const data = docSnap.data() as { id?: unknown; productIds?: unknown };
            const catId = typeof data?.id === 'string' && data.id.trim() ? data.id.trim() : docSnap.id;
            const normalized = normalizeSectionOrderIds(data?.productIds);
            if (normalized.length > 0) {
              cloudMap[catId] = normalized;
            }
          });
          setSectionOrders(cloudMap);
          saveLocalSectionOrders(cloudMap);
          void dbSet(DB_KEYS.sectionOrders, cloudMap);
          setSectionOrdersCloudStatus('synced');
        }
      } else {
        // When `store_section_orders` rules aren't deployed yet, seamlessly use `store_products.orderIndex`
        if (productsRes.status === 'fulfilled') {
          if (Object.keys(derivedOrdersFromProducts).length > 0) {
            setSectionOrders(derivedOrdersFromProducts);
            saveLocalSectionOrders(derivedOrdersFromProducts);
            void dbSet(DB_KEYS.sectionOrders, derivedOrdersFromProducts);
          } else {
            const localOverride = readLocalSectionOrders();
            if (localOverride) setSectionOrders(localOverride);
          }
          setSectionOrdersCloudStatus('synced');
        } else {
          const code = (sectionOrdersRes.reason as { code?: string })?.code;
          if (code === 'permission-denied') {
            setSectionOrdersCloudStatus('rules-pending');
          }
          const localOverride = readLocalSectionOrders();
          if (localOverride) setSectionOrders(localOverride);
        }
      }

      setIsHydrated(true);
    };

    void hydrateLocalCache().then(() => syncPublicCatalogFromCloud());

    const handleOnline = () => {
      void syncPublicCatalogFromCloud();
    };
    window.addEventListener('online', handleOnline);

    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  // ── 2. SUBSCRIBE TO ORDERS (Admin gets all orders; Customer gets only their own) ──
  useEffect(() => {
    if (!isFirebaseConfigured || !firebaseDb) return;
    if (!user) {
      setOrders([]);
      return;
    }

    const db = firebaseDb;
    const ordersRef = collection(db, FS_COLS.orders);
    const q = isAdmin
      ? query(ordersRef, limit(100))
      : query(ordersRef, where('userId', '==', user.id), limit(100));

    let unsub: (() => void) | null = null;
    const attachOrdersListener = () => {
      if (unsub || !isBrowserOnline()) return;
      unsub = onSnapshot(
        q,
        (snap) => {
          const list = snap.docs
            .map((d) => d.data() as OrderRecord)
            .sort((a, b) => (b.isoTimestamp || '').localeCompare(a.isoTimestamp || ''));
          setOrders(list);
          void dbSet(DB_KEYS.orders, list);
        },
        (err) => {
          if (!isFirestoreUnavailableError(err)) {
            console.warn('[SKAUNS] Orders sync paused:', err);
          }
        }
      );
    };

    attachOrdersListener();
    window.addEventListener('online', attachOrdersListener);

    return () => {
      window.removeEventListener('online', attachOrdersListener);
      if (unsub) unsub();
    };
  }, [user, isAdmin]);

  // Safely swallow transient network errors on background cloud writes so they never surface as unhandled rejections
  const runCloudWrite = useCallback((operation: Promise<unknown>, label: string) => {
    void operation.catch((err) => {
      if (!isFirestoreUnavailableError(err)) {
        console.warn(`[SKAUNS] Cloud write failed (${label}):`, err);
      }
    });
  }, []);

  // Helper: batch-seed a full array into Firestore if admin edits before initial cloud seed
  const batchWriteCollection = useCallback(async <T extends { id: string }>(colName: string, items: T[]) => {
    if (!isFirebaseConfigured || !firebaseDb) return;
    const batch = writeBatch(firebaseDb);
    items.forEach((item, idx) => {
      batch.set(
        doc(firebaseDb!, colName, item.id),
        stripUndefined({ ...(item as Record<string, unknown>), orderIndex: idx })
      );
    });
    await batch.commit();
  }, []);

  // Persist helpers — always update local React state & IndexedDB cache for offline resilience
  const persistLocal = useCallback(<T,>(key: string, next: T, setter: React.Dispatch<React.SetStateAction<T>>) => {
    setter(next);
    void dbSet(key, next);
  }, []);

  // ── PRODUCT CRUD ──
  const addProduct = (input: Omit<Product, 'id'> & { id?: string }): Product => {
    const slug =
      input.id?.trim() ||
      `${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Date.now().toString(36).slice(-4)}`;
    const newProduct: Product = {
      ...input,
      id: slug,
      images: input.images && input.images.length > 0 ? input.images : [input.image],
    };
    const next = [newProduct, ...products];
    persistLocal(DB_KEYS.products, next, setProducts);

    if (isFirebaseConfigured && firebaseDb) {
      if (!cloudHasDocs.current.products) {
        runCloudWrite(batchWriteCollection(FS_COLS.products, next), 'addProduct:batch');
      } else {
        runCloudWrite(
          setDoc(
            doc(firebaseDb, FS_COLS.products, newProduct.id),
            stripUndefined({ ...newProduct, orderIndex: 0 })
          ),
          'addProduct'
        );
      }
    }
    return newProduct;
  };

  const updateProduct = async (
    id: string,
    updates: Partial<Product>
  ): Promise<{ success: boolean; error?: string }> => {
    const next = products.map((p) => {
      if (p.id !== id) return p;
      const merged = { ...p, ...updates };
      if (merged.images && merged.images.length > 0 && !updates.image) {
        merged.image = merged.images[0];
      }
      return merged;
    });
    persistLocal(DB_KEYS.products, next, setProducts);

    if (isFirebaseConfigured && firebaseDb) {
      try {
        const updated = next.find((p) => p.id === id);
        if (updated) {
          await setDoc(doc(firebaseDb, FS_COLS.products, id), stripUndefined({ ...updated }), { merge: true });
        }
        return { success: true };
      } catch (err: unknown) {
        const msg = (err as { message?: string })?.message || 'Failed to sync update to Cloud Firestore';
        if (!isFirestoreUnavailableError(err)) {
          console.error('Error saving updated product to Firestore:', err);
        }
        return { success: false, error: msg };
      }
    }
    return { success: true };
  };

  const deleteProduct = async (id: string) => {
    // 1. Immediately track as deleted locally to eliminate any UI flicker
    const deletedIds = getLocalDeletedIds();
    deletedIds.add(id);
    saveLocalDeletedIds(deletedIds);

    // 2. Filter out of state immediately (including trending & section orders)
    const prodToDelete = products.find((p) => p.id === id) || defaultProducts.find((p) => p.id === id);
    const next = products.filter((p) => p.id !== id);
    persistLocal(DB_KEYS.products, next, setProducts);

    if (trendingIds.includes(id)) {
      const nextTrending = trendingIds.filter((tid) => tid !== id);
      setTrendingIds(nextTrending);
      saveLocalTrendingIds(nextTrending);
      void dbSet(DB_KEYS.trending, nextTrending);
    }

    if (prodToDelete && sectionOrders[prodToDelete.category]?.includes(id)) {
      const updatedMap: SectionProductOrders = {
        ...sectionOrders,
        [prodToDelete.category]: sectionOrders[prodToDelete.category].filter((pid) => pid !== id),
      };
      setSectionOrders(updatedMap);
      saveLocalSectionOrders(updatedMap);
      void dbSet(DB_KEYS.sectionOrders, updatedMap);
    }

    // 3. Persist deletion to Cloud Firestore in the background with strictly valid tombstone payload
    if (isFirebaseConfigured && firebaseDb) {
      if (prodToDelete) {
        const validPayload = buildFirestoreProductPayload(prodToDelete, 0);
        runCloudWrite(
          setDoc(
            doc(firebaseDb, FS_COLS.products, id),
            {
              ...validPayload,
              tag: '__DELETED__',
            },
            { merge: true }
          ),
          'deleteProduct:tombstone'
        );
      } else {
        runCloudWrite(deleteDoc(doc(firebaseDb, FS_COLS.products, id)), 'deleteProduct:deleteDoc');
      }
    }
  };

  // ── CATEGORY CRUD ──
  const addCategory = (cat: CategoryConfig) => {
    const cleanId = cat.id.trim().replace(/\s+/g, '');
    if (categories.some((c) => c.id.toLowerCase() === cleanId.toLowerCase())) return;
    const deletedCats = getLocalDeletedCategoryIds();
    deletedCats.delete(cleanId);
    saveLocalDeletedCategoryIds(deletedCats);
    const created: CategoryConfig = { ...cat, id: cleanId, orderIndex: categories.length };
    const next = [...categories, created];
    persistLocal(DB_KEYS.categories, next, setCategories);

    if (isFirebaseConfigured && firebaseDb) {
      if (!cloudHasDocs.current.categories) {
        runCloudWrite(batchWriteCollection(FS_COLS.categories, next), 'addCategory:batch');
      } else {
        runCloudWrite(
          setDoc(doc(firebaseDb, FS_COLS.categories, created.id), stripUndefined({ ...created })),
          'addCategory'
        );
      }
    }
  };

  const updateCategory = (id: string, updates: Partial<CategoryConfig>) => {
    const next = categories.map((c) => (c.id === id ? { ...c, ...updates } : c));
    persistLocal(DB_KEYS.categories, next, setCategories);

    if (isFirebaseConfigured && firebaseDb) {
      if (!cloudHasDocs.current.categories) {
        runCloudWrite(batchWriteCollection(FS_COLS.categories, next), 'updateCategory:batch');
      } else {
        const updated = next.find((c) => c.id === id);
        if (updated) {
          runCloudWrite(
            setDoc(doc(firebaseDb, FS_COLS.categories, id), stripUndefined({ ...updated }), { merge: true }),
            'updateCategory'
          );
        }
      }
    }
  };

  const deleteCategory = (id: string) => {
    const deletedCats = getLocalDeletedCategoryIds();
    deletedCats.add(id);
    saveLocalDeletedCategoryIds(deletedCats);
    const next = categories.filter((c) => c.id !== id);
    persistLocal(DB_KEYS.categories, next, setCategories);

    if (isFirebaseConfigured && firebaseDb) {
      if (!cloudHasDocs.current.categories) {
        runCloudWrite(batchWriteCollection(FS_COLS.categories, next), 'deleteCategory:batch');
      } else {
        runCloudWrite(deleteDoc(doc(firebaseDb, FS_COLS.categories, id)), 'deleteCategory');
      }
    }
  };

  // ── SECTION BANNER CRUD ──
  const addSectionBanner = (banner: Omit<SectionBannerConfig, 'id'> & { id?: string }) => {
    const id = banner.id?.trim() || `banner-${Date.now().toString(36)}`;
    const created: SectionBannerConfig = { ...banner, id, orderIndex: sectionBanners.length };
    const next = [...sectionBanners, created];
    persistLocal(DB_KEYS.sectionBanners, next, setSectionBanners);

    if (isFirebaseConfigured && firebaseDb) {
      if (!cloudHasDocs.current.banners) {
        runCloudWrite(batchWriteCollection(FS_COLS.banners, next), 'addSectionBanner:batch');
      } else {
        runCloudWrite(
          setDoc(doc(firebaseDb, FS_COLS.banners, created.id), stripUndefined({ ...created })),
          'addSectionBanner'
        );
      }
    }
  };

  const updateSectionBanner = (id: string, updates: Partial<SectionBannerConfig>) => {
    const next = sectionBanners.map((b) => (b.id === id ? { ...b, ...updates } : b));
    persistLocal(DB_KEYS.sectionBanners, next, setSectionBanners);

    if (isFirebaseConfigured && firebaseDb) {
      if (!cloudHasDocs.current.banners) {
        runCloudWrite(batchWriteCollection(FS_COLS.banners, next), 'updateSectionBanner:batch');
      } else {
        const updated = next.find((b) => b.id === id);
        if (updated) {
          runCloudWrite(
            setDoc(doc(firebaseDb, FS_COLS.banners, id), stripUndefined({ ...updated }), { merge: true }),
            'updateSectionBanner'
          );
        }
      }
    }
  };

  const deleteSectionBanner = (id: string) => {
    const next = sectionBanners.filter((b) => b.id !== id);
    persistLocal(DB_KEYS.sectionBanners, next, setSectionBanners);

    if (isFirebaseConfigured && firebaseDb) {
      if (!cloudHasDocs.current.banners) {
        runCloudWrite(batchWriteCollection(FS_COLS.banners, next), 'deleteSectionBanner:batch');
      } else {
        runCloudWrite(deleteDoc(doc(firebaseDb, FS_COLS.banners, id)), 'deleteSectionBanner');
      }
    }
  };

  // ── HERO SLIDE CRUD ──
  const addHeroSlide = (slide: Omit<HeroSlideConfig, 'id'> & { id?: string }) => {
    const id = slide.id?.trim() || `hero-${Date.now().toString(36)}`;
    const created: HeroSlideConfig = { ...slide, id, orderIndex: heroSlides.length };
    const next = [...heroSlides, created];
    persistLocal(DB_KEYS.heroSlides, next, setHeroSlides);

    if (isFirebaseConfigured && firebaseDb) {
      if (!cloudHasDocs.current.heroSlides) {
        runCloudWrite(batchWriteCollection(FS_COLS.heroSlides, next), 'addHeroSlide:batch');
      } else {
        runCloudWrite(
          setDoc(doc(firebaseDb, FS_COLS.heroSlides, created.id), stripUndefined({ ...created })),
          'addHeroSlide'
        );
      }
    }
  };

  const updateHeroSlide = (id: string, updates: Partial<HeroSlideConfig>) => {
    const next = heroSlides.map((s) => (s.id === id ? { ...s, ...updates } : s));
    persistLocal(DB_KEYS.heroSlides, next, setHeroSlides);

    if (isFirebaseConfigured && firebaseDb) {
      if (!cloudHasDocs.current.heroSlides) {
        runCloudWrite(batchWriteCollection(FS_COLS.heroSlides, next), 'updateHeroSlide:batch');
      } else {
        const updated = next.find((s) => s.id === id);
        if (updated) {
          runCloudWrite(
            setDoc(doc(firebaseDb, FS_COLS.heroSlides, id), stripUndefined({ ...updated }), { merge: true }),
            'updateHeroSlide'
          );
        }
      }
    }
  };

  const deleteHeroSlide = (id: string) => {
    if (heroSlides.length <= 1) return;
    const next = heroSlides.filter((s) => s.id !== id);
    persistLocal(DB_KEYS.heroSlides, next, setHeroSlides);

    if (isFirebaseConfigured && firebaseDb) {
      if (!cloudHasDocs.current.heroSlides) {
        runCloudWrite(batchWriteCollection(FS_COLS.heroSlides, next), 'deleteHeroSlide:batch');
      } else {
        runCloudWrite(deleteDoc(doc(firebaseDb, FS_COLS.heroSlides, id)), 'deleteHeroSlide');
      }
    }
  };

  const moveHeroSlide = (id: string, direction: 'up' | 'down') => {
    const idx = heroSlides.findIndex((s) => s.id === id);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= heroSlides.length) return;
    const copy = [...heroSlides];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    const reindexed: HeroSlideConfig[] = copy.map((s, i) => ({ ...s, orderIndex: i }));
    persistLocal(DB_KEYS.heroSlides, reindexed, setHeroSlides);

    if (isFirebaseConfigured && firebaseDb) {
      runCloudWrite(batchWriteCollection(FS_COLS.heroSlides, reindexed), 'moveHeroSlide:batch');
    }
  };

  // ── TRENDING CURATION & SEQUENCE ──
  const setTrendingOrder = async (
    nextIdsRaw: string[]
  ): Promise<{ success: boolean; cloudSynced: boolean; error?: string }> => {
    const cleanIds = normalizeTrendingIds(nextIdsRaw);
    setTrendingIds(cleanIds);
    saveLocalTrendingIds(cleanIds);
    void dbSet(DB_KEYS.trending, cleanIds);

    if (isFirebaseConfigured && firebaseDb) {
      try {
        await setDoc(
          doc(firebaseDb, FS_COLS.trending, 'featured'),
          {
            id: 'featured',
            productIds: cleanIds,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
        setTrendingCloudStatus('synced');
        return { success: true, cloudSynced: true };
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        if (code === 'permission-denied') {
          setTrendingCloudStatus('rules-pending');
        }
        const msg = (err as { message?: string })?.message || 'Saved locally; deploy updated firestore.rules for cloud sync.';
        return { success: true, cloudSynced: false, error: msg };
      }
    }
    setTrendingCloudStatus('local');
    return { success: true, cloudSynced: false };
  };

  const toggleTrendingItem = (productId: string) => {
    const nextIds = toggleTrendingProduct(trendingIds, productId);
    return setTrendingOrder(nextIds);
  };

  const moveTrendingItem = (productId: string, direction: MoveDirection) => {
    const nextIds = moveTrendingProduct(trendingIds, productId, direction);
    return setTrendingOrder(nextIds);
  };

  const reorderTrendingItem = (productId: string, targetIndex: number) => {
    const nextIds = reorderTrendingProductToIndex(trendingIds, productId, targetIndex);
    return setTrendingOrder(nextIds);
  };

  const resetTrendingDefaults = () => {
    return setTrendingOrder(DEFAULT_TRENDING_PRODUCT_IDS);
  };

  const trendingProducts = resolveTrendingProducts(trendingIds, products);

  // ── PER-SECTION PRODUCT SEQUENCE (1ST VIEWED IN EACH SECTION) ──
  const getSectionProducts = useCallback(
    (categoryId: string) => getOrderedCategoryProducts(categoryId, products, sectionOrders),
    [products, sectionOrders]
  );

  const persistSectionOrderForCategory = async (
    categoryId: string,
    nextMap: SectionProductOrders
  ): Promise<{ success: boolean; cloudSynced: boolean; error?: string }> => {
    setSectionOrders(nextMap);
    saveLocalSectionOrders(nextMap);
    void dbSet(DB_KEYS.sectionOrders, nextMap);

    const catIds = nextMap[categoryId];
    if (isFirebaseConfigured && firebaseDb) {
      const db = firebaseDb;

      const syncOrderViaStoreProducts = async () => {
        const orderedProducts =
          catIds && catIds.length > 0
            ? getOrderedCategoryProducts(categoryId, products, nextMap)
            : products.filter((p) => p.category === categoryId);
        if (orderedProducts.length === 0) return;

        const batch = writeBatch(db);
        orderedProducts.forEach((prod, idx) => {
          batch.set(
            doc(db, FS_COLS.products, prod.id),
            buildFirestoreProductPayload(prod, idx)
          );
        });
        await batch.commit();
      };

      try {
        if (!catIds || catIds.length === 0) {
          await deleteDoc(doc(db, FS_COLS.sectionOrders, categoryId));
        } else {
          await setDoc(
            doc(db, FS_COLS.sectionOrders, categoryId),
            {
              id: categoryId,
              productIds: catIds,
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
        }
        // Keep store_products orderIndex aligned in background when possible
        void syncOrderViaStoreProducts().catch(() => {});
        setSectionOrdersCloudStatus('synced');
        return { success: true, cloudSynced: true };
      } catch {
        // Fallback: persist full 1st, 2nd, 3rd... sequence directly onto `store_products.orderIndex`,
        // which is already allowed by existing Firestore rules without requiring a rules redeploy.
        try {
          await syncOrderViaStoreProducts();
          setSectionOrdersCloudStatus('synced');
          return { success: true, cloudSynced: true };
        } catch (fallbackErr: unknown) {
          const code = (fallbackErr as { code?: string })?.code;
          if (code === 'permission-denied') {
            setSectionOrdersCloudStatus('rules-pending');
          } else {
            setSectionOrdersCloudStatus('local');
          }
          const msg =
            (fallbackErr as { message?: string })?.message ||
            'Saved locally on this browser. Sign in with the master admin Google account to sync across devices.';
          return { success: true, cloudSynced: false, error: msg };
        }
      }
    }
    setSectionOrdersCloudStatus('local');
    return { success: true, cloudSynced: false };
  };

  const setSectionOrder = (categoryId: string, orderedIds: string[]) => {
    const cleanIds = normalizeSectionOrderIds(orderedIds);
    const nextMap: SectionProductOrders = {
      ...sectionOrders,
      [categoryId]: cleanIds,
    };
    return persistSectionOrderForCategory(categoryId, nextMap);
  };

  const setSectionFirstItem = (categoryId: string, productId: string) => {
    const nextMap = setSectionFirstProduct(sectionOrders, categoryId, productId, products);
    return persistSectionOrderForCategory(categoryId, nextMap);
  };

  const moveSectionItem = (categoryId: string, productId: string, direction: MoveDirection) => {
    const nextMap = moveSectionProduct(sectionOrders, categoryId, productId, direction, products);
    return persistSectionOrderForCategory(categoryId, nextMap);
  };

  const reorderSectionItem = (categoryId: string, productId: string, targetIndex: number) => {
    const nextMap = reorderSectionProductToIndex(
      sectionOrders,
      categoryId,
      productId,
      targetIndex,
      products
    );
    return persistSectionOrderForCategory(categoryId, nextMap);
  };

  const resetSectionOrder = (categoryId: string) => {
    const nextMap = clearSectionOrder(sectionOrders, categoryId);
    return persistSectionOrderForCategory(categoryId, nextMap);
  };

  // ── ORDERS ──
  const recordOrder = (order: OrderDispatchData): OrderRecord => {
    const record: OrderRecord = {
      ...order,
      userId: order.accountInfo?.userId || user?.id || 'guest',
      status: 'Pending Verification',
      paymentScreenshot: order.paymentScreenshot,
    };
    const next = [record, ...orders];
    persistLocal(DB_KEYS.orders, next, setOrders);

    if (isFirebaseConfigured && firebaseDb) {
      const payload = stripUndefined({ ...record });
      setDoc(doc(firebaseDb, FS_COLS.orders, record.orderId), payload)
        .then(() => {
          console.log('[SKAUNS] Order successfully written to Cloud Firestore:', record.orderId);
        })
        .catch(async (err) => {
          console.warn('[SKAUNS] Firestore order write failed, retrying without screenshot:', err);
          if (record.paymentScreenshot) {
            const { paymentScreenshot, ...fallbackPayload } = record;
            await setDoc(doc(firebaseDb!, FS_COLS.orders, record.orderId), stripUndefined(fallbackPayload))
              .then(() => console.log('[SKAUNS] Fallback order written without screenshot'))
              .catch((e) => console.error('[SKAUNS] All Firestore order writes failed:', e));
          }
        });
    }
    return record;
  };

  const updateOrderStatus = (orderId: string, status: OrderStatus) => {
    const next = orders.map((o) => (o.orderId === orderId ? { ...o, status } : o));
    persistLocal(DB_KEYS.orders, next, setOrders);

    if (isFirebaseConfigured && firebaseDb) {
      runCloudWrite(
        setDoc(doc(firebaseDb, FS_COLS.orders, orderId), { status }, { merge: true }),
        'updateOrderStatus'
      );
    }
  };

  const deleteOrder = (orderId: string) => {
    const next = orders.filter((o) => o.orderId !== orderId);
    persistLocal(DB_KEYS.orders, next, setOrders);

    if (isFirebaseConfigured && firebaseDb) {
      runCloudWrite(deleteDoc(doc(firebaseDb, FS_COLS.orders, orderId)), 'deleteOrder');
    }
  };

  const syncDefaultsToCloud = async () => {
    if (!isFirebaseConfigured || !firebaseDb) return;
    await Promise.all([
      batchWriteCollection(FS_COLS.products, defaultProducts),
      batchWriteCollection(FS_COLS.categories, DEFAULT_CATEGORIES),
      batchWriteCollection(FS_COLS.banners, DEFAULT_SECTION_BANNERS),
      batchWriteCollection(FS_COLS.heroSlides, DEFAULT_HERO_SLIDES),
    ]);
  };

  const resetStoreToDefaults = async () => {
    try {
      localStorage.removeItem(DELETED_PRODUCTS_KEY);
      localStorage.removeItem(DELETED_CATEGORIES_KEY);
    } catch {
      // Ignore
    }
    if (isFirebaseConfigured && firebaseDb) {
      await syncDefaultsToCloud();
    } else {
      await Promise.all([
        dbDelete(DB_KEYS.products),
        dbDelete(DB_KEYS.categories),
        dbDelete(DB_KEYS.sectionBanners),
        dbDelete(DB_KEYS.heroSlides),
        dbDelete(DB_KEYS.trending),
        dbDelete(DB_KEYS.sectionOrders),
      ]);
    }
    saveLocalTrendingIds(DEFAULT_TRENDING_PRODUCT_IDS);
    saveLocalSectionOrders({});
    setProducts(defaultProducts);
    setCategories(DEFAULT_CATEGORIES);
    setSectionBanners(DEFAULT_SECTION_BANNERS);
    setHeroSlides(DEFAULT_HERO_SLIDES);
    setTrendingIds(DEFAULT_TRENDING_PRODUCT_IDS);
    setSectionOrders({});
  };

  return (
    <StoreContext.Provider
      value={{
        products,
        categories,
        sectionBanners,
        heroSlides,
        trendingIds,
        trendingProducts,
        trendingCloudStatus,
        sectionOrders,
        sectionOrdersCloudStatus,
        orders,
        isHydrated,
        isCloudSynced: isFirebaseConfigured,
        addProduct,
        updateProduct,
        deleteProduct,
        addCategory,
        updateCategory,
        deleteCategory,
        addSectionBanner,
        updateSectionBanner,
        deleteSectionBanner,
        addHeroSlide,
        updateHeroSlide,
        deleteHeroSlide,
        moveHeroSlide,
        setTrendingOrder,
        toggleTrendingItem,
        moveTrendingItem,
        reorderTrendingItem,
        resetTrendingDefaults,
        getSectionProducts,
        setSectionFirstItem,
        setSectionOrder,
        moveSectionItem,
        reorderSectionItem,
        resetSectionOrder,
        recordOrder,
        updateOrderStatus,
        deleteOrder,
        syncDefaultsToCloud,
        resetStoreToDefaults,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return ctx;
}
