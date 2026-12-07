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
  CLOUD_SECTION_ORDERS_CONFIG_DOC_ID,
  CLOUD_TRENDING_CONFIG_DOC_ID,
  buildFirestoreBannerPayload,
  buildFirestoreProductPayload,
  buildSectionOrdersCloudMirrorPayload,
  buildTrendingCloudMirrorPayload,
  deriveSectionOrdersFromCloudProducts,
  extractSectionOrdersFromCloudProducts,
  extractTrendingFromCloudProducts,
  isBrowserOnline,
  isFirestoreUnavailableError,
  mergeCloudProducts,
  pickNewestCloudValue,
  type CloudProductRecord,
  type TimestampedCloudValue,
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

export interface CloudFullSyncResult {
  success: boolean;
  trendingSynced: boolean;
  sectionOrdersSynced: boolean;
  categoriesSynced: boolean;
  customerOrdersSynced: number;
  error?: string;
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
    subtitle: '350 GSM Cotton Terry Distressed Cut',
    sectionSubtitle: '350 GSM Distressed Boxy Terry',
    watermark: 'DISTRESSED',
    gsm: '350 GSM',
    defaultPrice: 1999,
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
    subtitle: 'Pure Cotton 360 GSM Wide-Leg',
    sectionSubtitle: 'Pure Cotton 360 GSM Wide-Leg',
    watermark: 'JOGGERS',
    gsm: '360 GSM',
    defaultPrice: 1499,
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
    gsm: '350 GSM',
    coolLine: 'Acid-washed charcoal 350 GSM heavyweight cotton terry with raw distressed hems and gothic skull-dagger back artwork.',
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
    categoryName: 'Pure Cotton Wide-Leg',
    gsm: '360 GSM',
    coolLine: '360 GSM pure cotton heavyweight wide-leg drape with full-leg cybersigil dragon and cathedral spire artwork.',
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
    badgeTitle: '360 GSM Pure Cotton',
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
    badgeTitle: '360 GSM Pure Cotton',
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
    badgeTitle: 'Heather Grey 360 GSM Pure Cotton',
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
    badgeTitle: 'Acid-Wash 350 GSM Cut',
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

  syncAllOrdersAndTrendingToCloud: () => Promise<CloudFullSyncResult>;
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
const PENDING_CLOUD_SYNC_KEY = 'skauns_pending_cloud_sync_v1';

interface PendingCloudSyncFlags {
  trending?: boolean;
  sectionOrders?: boolean;
}

function readPendingCloudSyncFlags(): PendingCloudSyncFlags {
  try {
    const raw = localStorage.getItem(PENDING_CLOUD_SYNC_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as PendingCloudSyncFlags;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function savePendingCloudSyncFlags(flags: PendingCloudSyncFlags) {
  try {
    localStorage.setItem(PENDING_CLOUD_SYNC_KEY, JSON.stringify(flags));
  } catch {
    // Ignore
  }
}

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
      let nextCat = c;
      if (nextCat.id === 'Distressed Boxy Hoodie') {
        nextCat = {
          ...nextCat,
          gsm: nextCat.gsm === '360 GSM' ? '350 GSM' : nextCat.gsm,
          subtitle:
            nextCat.subtitle === 'Heavyweight Distressed Boxy Cut'
              ? '350 GSM Cotton Terry Distressed Cut'
              : nextCat.subtitle,
          sectionSubtitle:
            nextCat.sectionSubtitle === 'Distressed Boxy Heavyweight'
              ? '350 GSM Distressed Boxy Terry'
              : nextCat.sectionSubtitle,
          defaultPrice: nextCat.defaultPrice === 1499 ? 1999 : nextCat.defaultPrice,
        };
      } else if (nextCat.id === 'Joggers') {
        nextCat = {
          ...nextCat,
          subtitle: nextCat.subtitle.includes('Fleece')
            ? 'Pure Cotton 360 GSM Wide-Leg'
            : nextCat.subtitle,
          sectionSubtitle: nextCat.sectionSubtitle.includes('Fleece')
            ? 'Pure Cotton 360 GSM Wide-Leg'
            : nextCat.sectionSubtitle,
          defaultPrice: nextCat.defaultPrice === 1399 ? 1499 : nextCat.defaultPrice,
        };
      }
      map.set(nextCat.id, nextCat);
    }
  });
  DEFAULT_CATEGORIES.forEach((defCat) => {
    if (!deletedCats.has(defCat.id) && !map.has(defCat.id)) {
      map.set(defCat.id, defCat);
    }
  });
  return sortCategoriesByCanonicalOrder(Array.from(map.values()));
}

function migrateLegacyBanners(list: SectionBannerConfig[]): SectionBannerConfig[] {
  return list.map((b) => {
    if (b.categoryId === 'Distressed Boxy Hoodie') {
      return {
        ...b,
        gsm: b.gsm === '360 GSM' ? '350 GSM' : b.gsm,
        coolLine: b.coolLine.includes('heavyweight fleece')
          ? 'Acid-washed charcoal 350 GSM heavyweight cotton terry with raw distressed hems and gothic skull-dagger back artwork.'
          : b.coolLine,
      };
    }
    if (b.categoryId === 'Joggers') {
      return {
        ...b,
        categoryName: b.categoryName.includes('Fleece') ? 'Pure Cotton Wide-Leg' : b.categoryName,
        coolLine: b.coolLine.startsWith('Heavyweight 360 GSM wide-leg drape')
          ? '360 GSM pure cotton heavyweight wide-leg drape with full-leg cybersigil dragon and cathedral spire artwork.'
          : b.coolLine,
      };
    }
    return b;
  });
}

function migrateLegacyHeroSlides(list: HeroSlideConfig[]): HeroSlideConfig[] {
  return list.map((slide) => {
    if (slide.id === 'hero-11' && slide.badgeTitle.includes('360 GSM')) {
      return { ...slide, badgeTitle: slide.badgeTitle.replace('360 GSM', '350 GSM') };
    }
    if ((slide.id === 'hero-1' || slide.id === 'hero-5') && slide.badgeTitle.includes('Fleece')) {
      return { ...slide, badgeTitle: '360 GSM Pure Cotton' };
    }
    if (slide.id === 'hero-9' && slide.badgeTitle === 'Heather Grey 360 GSM') {
      return { ...slide, badgeTitle: 'Heather Grey 360 GSM Pure Cotton' };
    }
    return slide;
  });
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, isFirebaseUserLoggedIn } = useAuth();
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
    trending: false,
    sectionOrders: false,
  });
  const didAutoPushRef = useRef(false);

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
        setSectionBanners(migrateLegacyBanners(savedBanners));
      }
      if (savedHero && Array.isArray(savedHero) && savedHero.length > 0) {
        setHeroSlides(migrateLegacyHeroSlides(savedHero));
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
      let trendingMirrorFromProducts: TimestampedCloudValue<string[]> | null = null;
      let sectionOrdersMirrorFromProducts: TimestampedCloudValue<SectionProductOrders> | null = null;

      if (productsRes.status === 'fulfilled') {
        const snap = productsRes.value;
        const deletedIds = getLocalDeletedIds();
        if (snap.empty) {
          cloudHasDocs.current.products = false;
          setProducts(defaultProducts.filter((p) => !deletedIds.has(p.id)));
        } else {
          cloudHasDocs.current.products = true;
          const cloudDocs = snap.docs.map((d) => d.data() as CloudProductRecord);
          trendingMirrorFromProducts = extractTrendingFromCloudProducts(cloudDocs);
          sectionOrdersMirrorFromProducts = extractSectionOrdersFromCloudProducts(cloudDocs);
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
          const list = migrateLegacyBanners(
            snap.docs
              .map((d) => d.data() as SectionBannerConfig)
              .sort((a, b) => (a.orderIndex ?? 999) - (b.orderIndex ?? 999))
          );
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
          const list = migrateLegacyHeroSlides(
            snap.docs
              .map((d) => d.data() as HeroSlideConfig)
              .sort((a, b) => (a.orderIndex ?? 999) - (b.orderIndex ?? 999))
          );
          setHeroSlides(list);
          void dbSet(DB_KEYS.heroSlides, list);
        }
      }

      // Resolve Trending list from BOTH `store_trending/featured` AND `store_products/__skauns_trending__`
      let primaryTrending: TimestampedCloudValue<string[]> | null = null;
      if (trendingRes.status === 'fulfilled' && trendingRes.value.exists()) {
        const data = trendingRes.value.data() as { productIds?: unknown; updatedAt?: unknown };
        if (Array.isArray(data?.productIds)) {
          primaryTrending = {
            value: normalizeTrendingIds(data.productIds),
            updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
          };
        }
      }

      const resolvedCloudTrending = pickNewestCloudValue(primaryTrending, trendingMirrorFromProducts);
      const pendingFlags = readPendingCloudSyncFlags();

      if (resolvedCloudTrending) {
        cloudHasDocs.current.trending = true;
        if (!pendingFlags.trending) {
          const normalized = normalizeTrendingIds(resolvedCloudTrending.value);
          setTrendingIds(normalized);
          saveLocalTrendingIds(normalized);
          void dbSet(DB_KEYS.trending, normalized);
        }
        setTrendingCloudStatus('synced');
      } else if (trendingRes.status === 'fulfilled' || productsRes.status === 'fulfilled') {
        cloudHasDocs.current.trending = false;
        const localOverride = readLocalTrendingIds();
        if (localOverride) setTrendingIds(localOverride);
        setTrendingCloudStatus('synced');
      } else {
        const code = (trendingRes.status === 'rejected' ? (trendingRes.reason as { code?: string })?.code : '');
        if (code === 'permission-denied') {
          setTrendingCloudStatus('rules-pending');
        }
        const localOverride = readLocalTrendingIds();
        if (localOverride) setTrendingIds(localOverride);
      }

      // Resolve All Category Section Orders from `store_section_orders`, `store_products/__skauns_section_orders__`, and `store_products.orderIndex`
      let primarySectionOrders: TimestampedCloudValue<SectionProductOrders> | null = null;
      if (sectionOrdersRes.status === 'fulfilled' && !sectionOrdersRes.value.empty) {
        const cloudMap: SectionProductOrders = {};
        let latestUpdatedAt = '';
        sectionOrdersRes.value.docs.forEach((docSnap) => {
          const data = docSnap.data() as { id?: unknown; productIds?: unknown; updatedAt?: unknown };
          const catId = typeof data?.id === 'string' && data.id.trim() ? data.id.trim() : docSnap.id;
          const normalized = normalizeSectionOrderIds(data?.productIds);
          if (normalized.length > 0) {
            cloudMap[catId] = normalized;
          }
          if (typeof data?.updatedAt === 'string' && data.updatedAt > latestUpdatedAt) {
            latestUpdatedAt = data.updatedAt;
          }
        });
        if (Object.keys(cloudMap).length > 0) {
          primarySectionOrders = { value: cloudMap, updatedAt: latestUpdatedAt };
        }
      }

      const newestExplicitSectionOrders = pickNewestCloudValue(
        primarySectionOrders,
        sectionOrdersMirrorFromProducts
      );
      const combinedCloudSectionOrders: SectionProductOrders = {
        ...derivedOrdersFromProducts,
        ...(newestExplicitSectionOrders?.value ?? {}),
      };

      if (Object.keys(combinedCloudSectionOrders).length > 0) {
        cloudHasDocs.current.sectionOrders = true;
        if (!pendingFlags.sectionOrders) {
          setSectionOrders(combinedCloudSectionOrders);
          saveLocalSectionOrders(combinedCloudSectionOrders);
          void dbSet(DB_KEYS.sectionOrders, combinedCloudSectionOrders);
        }
        setSectionOrdersCloudStatus('synced');
      } else if (sectionOrdersRes.status === 'fulfilled' || productsRes.status === 'fulfilled') {
        cloudHasDocs.current.sectionOrders = false;
        const localOverride = readLocalSectionOrders();
        if (localOverride) setSectionOrders(localOverride);
        setSectionOrdersCloudStatus('synced');
      } else {
        const code = (sectionOrdersRes.status === 'rejected' ? (sectionOrdersRes.reason as { code?: string })?.code : '');
        if (code === 'permission-denied') {
          setSectionOrdersCloudStatus('rules-pending');
        }
        const localOverride = readLocalSectionOrders();
        if (localOverride) setSectionOrders(localOverride);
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
      if (isFirebaseConfigured && firebaseDb) {
        const updatedAt = new Date().toISOString();
        runCloudWrite(
          setDoc(
            doc(firebaseDb, FS_COLS.products, CLOUD_TRENDING_CONFIG_DOC_ID),
            buildTrendingCloudMirrorPayload(nextTrending, updatedAt)
          ),
          'deleteProduct:trendingMirror'
        );
      }
    }

    if (prodToDelete && sectionOrders[prodToDelete.category]?.includes(id)) {
      const updatedMap: SectionProductOrders = {
        ...sectionOrders,
        [prodToDelete.category]: sectionOrders[prodToDelete.category].filter((pid) => pid !== id),
      };
      setSectionOrders(updatedMap);
      saveLocalSectionOrders(updatedMap);
      void dbSet(DB_KEYS.sectionOrders, updatedMap);
      if (isFirebaseConfigured && firebaseDb) {
        const mirrorPayload = buildSectionOrdersCloudMirrorPayload(updatedMap, new Date().toISOString());
        if (mirrorPayload) {
          runCloudWrite(
            setDoc(doc(firebaseDb, FS_COLS.products, CLOUD_SECTION_ORDERS_CONFIG_DOC_ID), mirrorPayload),
            'deleteProduct:sectionOrdersMirror'
          );
        }
      }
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
  const writeTrendingToCloud = useCallback(async (cleanIds: string[]): Promise<{ cloudSynced: boolean; error?: string }> => {
    if (!isFirebaseConfigured || !firebaseDb) {
      setTrendingCloudStatus('local');
      return { cloudSynced: false };
    }

    const db = firebaseDb;
    const updatedAt = new Date().toISOString();
    const mirrorPayload = buildTrendingCloudMirrorPayload(cleanIds, updatedAt);

    // Write to BOTH `store_trending/featured` (when new rules are published) AND
    // `store_products/__skauns_trending__` (works immediately under existing `store_products` rules).
    const [primaryRes, mirrorRes] = await Promise.allSettled([
      setDoc(
        doc(db, FS_COLS.trending, 'featured'),
        {
          id: 'featured',
          productIds: cleanIds,
          updatedAt,
        },
        { merge: true }
      ),
      setDoc(doc(db, FS_COLS.products, CLOUD_TRENDING_CONFIG_DOC_ID), mirrorPayload),
    ]);

    if (primaryRes.status === 'fulfilled' || mirrorRes.status === 'fulfilled') {
      cloudHasDocs.current.trending = true;
      const flags = readPendingCloudSyncFlags();
      if (flags.trending) {
        savePendingCloudSyncFlags({ ...flags, trending: false });
      }
      setTrendingCloudStatus('synced');
      return { cloudSynced: true };
    }

    const reason = (mirrorRes.status === 'rejected' ? mirrorRes.reason : primaryRes.status === 'rejected' ? primaryRes.reason : null) as {
      code?: string;
      message?: string;
    } | null;

    savePendingCloudSyncFlags({ ...readPendingCloudSyncFlags(), trending: true });
    if (reason?.code === 'permission-denied') {
      setTrendingCloudStatus('rules-pending');
      return {
        cloudSynced: false,
        error: 'Saved locally — sign in with your Master Admin account to sync to Cloud Firestore.',
      };
    }

    setTrendingCloudStatus('local');
    return {
      cloudSynced: false,
      error: reason?.message || 'Saved locally; will sync once connected to Cloud Firestore.',
    };
  }, []);

  const setTrendingOrder = async (
    nextIdsRaw: string[]
  ): Promise<{ success: boolean; cloudSynced: boolean; error?: string }> => {
    const cleanIds = normalizeTrendingIds(nextIdsRaw);
    setTrendingIds(cleanIds);
    saveLocalTrendingIds(cleanIds);
    void dbSet(DB_KEYS.trending, cleanIds);

    const res = await writeTrendingToCloud(cleanIds);
    return { success: true, cloudSynced: res.cloudSynced, error: res.error };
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
      const updatedAt = new Date().toISOString();

      const syncOrderViaStoreProducts = async () => {
        const orderedProducts =
          catIds && catIds.length > 0
            ? getOrderedCategoryProducts(categoryId, products, nextMap)
            : products.filter((p) => p.category === categoryId);

        const batch = writeBatch(db);
        orderedProducts.forEach((prod, idx) => {
          batch.set(
            doc(db, FS_COLS.products, prod.id),
            buildFirestoreProductPayload(prod, idx)
          );
        });

        const mirrorPayload = buildSectionOrdersCloudMirrorPayload(nextMap, updatedAt);
        if (mirrorPayload) {
          batch.set(doc(db, FS_COLS.products, CLOUD_SECTION_ORDERS_CONFIG_DOC_ID), mirrorPayload);
        }
        await batch.commit();
      };

      const primaryPromise =
        !catIds || catIds.length === 0
          ? deleteDoc(doc(db, FS_COLS.sectionOrders, categoryId))
          : setDoc(
              doc(db, FS_COLS.sectionOrders, categoryId),
              {
                id: categoryId,
                productIds: catIds,
                updatedAt,
              },
              { merge: true }
            );

      const [primaryRes, productsMirrorRes] = await Promise.allSettled([
        primaryPromise,
        syncOrderViaStoreProducts(),
      ]);

      if (primaryRes.status === 'fulfilled' || productsMirrorRes.status === 'fulfilled') {
        cloudHasDocs.current.sectionOrders = true;
        const flags = readPendingCloudSyncFlags();
        if (flags.sectionOrders) {
          savePendingCloudSyncFlags({ ...flags, sectionOrders: false });
        }
        setSectionOrdersCloudStatus('synced');
        return { success: true, cloudSynced: true };
      }

      const fallbackErr =
        productsMirrorRes.status === 'rejected'
          ? productsMirrorRes.reason
          : primaryRes.status === 'rejected'
          ? primaryRes.reason
          : null;
      const code = (fallbackErr as { code?: string })?.code;
      savePendingCloudSyncFlags({ ...readPendingCloudSyncFlags(), sectionOrders: true });
      if (code === 'permission-denied') {
        setSectionOrdersCloudStatus('rules-pending');
      } else {
        setSectionOrdersCloudStatus('local');
      }
      const msg =
        code === 'permission-denied'
          ? 'Saved locally — sign in with your Master Admin account to sync to Cloud Firestore.'
          : (fallbackErr as { message?: string })?.message ||
            'Saved locally on this browser. Sign in with the Master Admin account to sync across devices.';
      return { success: true, cloudSynced: false, error: msg };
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

  const syncAllOrdersAndTrendingToCloud = useCallback(async (): Promise<CloudFullSyncResult> => {
    if (!isFirebaseConfigured || !firebaseDb) {
      return {
        success: false,
        trendingSynced: false,
        sectionOrdersSynced: false,
        categoriesSynced: false,
        customerOrdersSynced: 0,
        error: 'Cloud Firestore is not configured.',
      };
    }

    const db = firebaseDb;
    const updatedAt = new Date().toISOString();
    let trendingSynced = false;
    let sectionOrdersSynced = false;
    let categoriesSynced = false;
    let customerOrdersSynced = 0;
    let firstError: string | undefined;

    // 1. Sync Trending List (`store_trending/featured` + `store_products/__skauns_trending__`)
    const trendingRes = await writeTrendingToCloud(normalizeTrendingIds(trendingIds));
    trendingSynced = trendingRes.cloudSynced;
    if (!trendingSynced && trendingRes.error) {
      firstError = trendingRes.error;
    }

    // 2. Sync ALL Category Display Orders (`store_products.orderIndex` + `__skauns_section_orders__` + `store_section_orders`)
    const fullSectionOrdersMap: SectionProductOrders = {};
    categories.forEach((cat) => {
      const ordered = getOrderedCategoryProducts(cat.id, products, sectionOrders);
      if (ordered.length > 0) {
        fullSectionOrdersMap[cat.id] = ordered.map((p) => p.id);
      }
    });

    const sectionMirrorTask = async () => {
      const batch = writeBatch(db);
      categories.forEach((cat) => {
        const ordered = getOrderedCategoryProducts(cat.id, products, sectionOrders);
        ordered.forEach((prod, idx) => {
          batch.set(doc(db, FS_COLS.products, prod.id), buildFirestoreProductPayload(prod, idx));
        });
      });
      // Also write any products belonging to unlisted categories
      const listedCatIds = new Set(categories.map((c) => c.id));
      products.forEach((prod, idx) => {
        if (!listedCatIds.has(prod.category)) {
          batch.set(doc(db, FS_COLS.products, prod.id), buildFirestoreProductPayload(prod, idx));
        }
      });
      const mirrorPayload = buildSectionOrdersCloudMirrorPayload(fullSectionOrdersMap, updatedAt);
      if (mirrorPayload) {
        batch.set(doc(db, FS_COLS.products, CLOUD_SECTION_ORDERS_CONFIG_DOC_ID), mirrorPayload);
      }
      await batch.commit();
    };

    const dedicatedSectionOrdersTask = async () => {
      const batch = writeBatch(db);
      Object.entries(fullSectionOrdersMap).forEach(([catId, ids]) => {
        batch.set(
          doc(db, FS_COLS.sectionOrders, catId),
          { id: catId, productIds: ids, updatedAt },
          { merge: true }
        );
      });
      await batch.commit();
    };

    const [mirrorSecRes, dedicatedSecRes] = await Promise.allSettled([
      sectionMirrorTask(),
      dedicatedSectionOrdersTask(),
    ]);
    if (mirrorSecRes.status === 'fulfilled' || dedicatedSecRes.status === 'fulfilled') {
      sectionOrdersSynced = true;
      cloudHasDocs.current.sectionOrders = true;
      setSectionOrdersCloudStatus('synced');
      savePendingCloudSyncFlags({ ...readPendingCloudSyncFlags(), sectionOrders: false });
    } else {
      const err = (mirrorSecRes.reason || dedicatedSecRes.reason) as { code?: string; message?: string } | undefined;
      if (err?.code === 'permission-denied') {
        setSectionOrdersCloudStatus('rules-pending');
        firstError = firstError || 'Sign in with your Master Admin account to sync to Cloud Firestore.';
      } else {
        firstError = firstError || err?.message || 'Failed to sync category orders to Cloud Firestore.';
      }
    }

    // 3. Sync Category sequence (`Waffle -> Distressed Boxy Hoodie -> Hoodie -> Jogger -> Boxy Tees`)
    try {
      await batchWriteCollection(FS_COLS.categories, categories);
      categoriesSynced = true;
      cloudHasDocs.current.categories = true;
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (!firstError) {
        firstError =
          code === 'permission-denied'
            ? 'Sign in with your Master Admin account to sync to Cloud Firestore.'
            : (err as { message?: string })?.message || 'Category order sync failed.';
      }
    }

    // 4. Sync any local-only customer orders from IndexedDB into `store_orders`
    try {
      const cachedOrders = await dbGet<OrderRecord[]>(DB_KEYS.orders);
      const localOrders = Array.isArray(cachedOrders) ? cachedOrders : [];
      if (localOrders.length > 0 && isAdmin && isFirebaseUserLoggedIn) {
        const existingSnap = await getDocs(query(collection(db, FS_COLS.orders), limit(250)));
        const existingIds = new Set(existingSnap.docs.map((d) => d.id));
        const missingOrders = localOrders.filter((ord) => ord.orderId && !existingIds.has(ord.orderId));
        for (const ord of missingOrders) {
          try {
            await setDoc(doc(db, FS_COLS.orders, ord.orderId), stripUndefined({ ...ord }), { merge: true });
            customerOrdersSynced += 1;
          } catch {
            // Skip orders that don't pass create ownership rules
          }
        }
      }
    } catch {
      // Non-fatal: orders subscription remains active
    }

    return {
      success: trendingSynced && sectionOrdersSynced && categoriesSynced,
      trendingSynced,
      sectionOrdersSynced,
      categoriesSynced,
      customerOrdersSynced,
      error: firstError,
    };
  }, [
    batchWriteCollection,
    categories,
    isAdmin,
    isFirebaseUserLoggedIn,
    products,
    sectionOrders,
    trendingIds,
    writeTrendingToCloud,
  ]);

  // ── 3. AUTO-PUSH PENDING LOCAL TRENDING / CATEGORY ORDERS WHEN MASTER ADMIN AUTHENTICATES ──
  useEffect(() => {
    if (!isHydrated || !isFirebaseConfigured || !firebaseDb) return;
    if (!isAdmin || !isFirebaseUserLoggedIn) return;
    if (didAutoPushRef.current) return;

    const pending = readPendingCloudSyncFlags();
    const hasLocalCustomTrending =
      pending.trending || (!cloudHasDocs.current.trending && Boolean(readLocalTrendingIds()?.length));
    const hasLocalCustomOrders =
      pending.sectionOrders ||
      (!cloudHasDocs.current.sectionOrders && Object.keys(readLocalSectionOrders() ?? {}).length > 0);

    if (hasLocalCustomTrending || hasLocalCustomOrders) {
      didAutoPushRef.current = true;
      void syncAllOrdersAndTrendingToCloud();
    }
  }, [isHydrated, isAdmin, isFirebaseUserLoggedIn, syncAllOrdersAndTrendingToCloud]);

  const syncDefaultsToCloud = async () => {
    if (!isFirebaseConfigured || !firebaseDb) return;
    const db = firebaseDb;

    const productsBatch = writeBatch(db);
    defaultProducts.forEach((p, idx) => {
      productsBatch.set(doc(db, FS_COLS.products, p.id), buildFirestoreProductPayload(p, idx));
    });

    const bannersBatch = writeBatch(db);
    DEFAULT_SECTION_BANNERS.forEach((b, idx) => {
      bannersBatch.set(doc(db, FS_COLS.banners, b.id), buildFirestoreBannerPayload(b, idx));
    });

    await Promise.all([
      productsBatch.commit(),
      batchWriteCollection(FS_COLS.categories, DEFAULT_CATEGORIES),
      bannersBatch.commit(),
      batchWriteCollection(FS_COLS.heroSlides, DEFAULT_HERO_SLIDES),
      writeTrendingToCloud(normalizeTrendingIds(trendingIds)),
    ]);
  };

  const resetStoreToDefaults = async () => {
    try {
      localStorage.removeItem(DELETED_PRODUCTS_KEY);
      localStorage.removeItem(DELETED_CATEGORIES_KEY);
      localStorage.removeItem(PENDING_CLOUD_SYNC_KEY);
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
        syncAllOrdersAndTrendingToCloud,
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
