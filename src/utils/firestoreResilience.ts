import type { Product } from '../data/products';

export const CLOUD_TRENDING_CONFIG_DOC_ID = 'skauns-sys-trending-config';
export const CLOUD_SECTION_ORDERS_CONFIG_DOC_ID = 'skauns-sys-section-orders-config';
export const SYSTEM_TRENDING_TAG = '__SYSTEM_TRENDING__';
export const SYSTEM_SECTION_ORDERS_TAG = '__SYSTEM_SECTION_ORDERS__';
export const SYSTEM_CONFIG_CATEGORY = '__CONFIG__';

export interface CloudProductRecord extends Product {
  orderIndex?: number;
  isDeleted?: boolean;
}

export interface TimestampedCloudValue<T> {
  value: T;
  updatedAt: string;
}

/**
 * Returns true if a `store_products` document is an internal SKAUNS cloud-sync
 * metadata mirror (such as Trending list or Section Orders) and must never appear
 * as a customer-facing catalog product.
 */
export function isSystemConfigProduct(docItem: Partial<CloudProductRecord> | null | undefined): boolean {
  if (!docItem) return false;
  if (
    docItem.id === CLOUD_TRENDING_CONFIG_DOC_ID ||
    docItem.id === CLOUD_SECTION_ORDERS_CONFIG_DOC_ID ||
    (typeof docItem.id === 'string' &&
      (docItem.id.startsWith('skauns-sys-') || docItem.id.startsWith('__skauns_')))
  ) {
    return true;
  }
  if (
    docItem.tag === SYSTEM_TRENDING_TAG ||
    docItem.tag === SYSTEM_SECTION_ORDERS_TAG ||
    docItem.category === SYSTEM_CONFIG_CATEGORY
  ) {
    return true;
  }
  return false;
}

/**
 * Returns true if the given error represents a Firestore network,
 * offline, or transient backend-unavailable condition.
 */
export function isFirestoreUnavailableError(error: unknown): boolean {
  if (!error) return false;
  const errObj = error as { code?: unknown; message?: unknown };
  const code = typeof errObj.code === 'string' ? errObj.code.toLowerCase() : '';
  const message =
    typeof errObj.message === 'string'
      ? errObj.message.toLowerCase()
      : typeof error === 'string'
        ? error.toLowerCase()
        : '';

  if (
    code === 'unavailable' ||
    code === 'firestore/unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'aborted'
  ) {
    return true;
  }

  return (
    message.includes('client is offline') ||
    message.includes('could not reach cloud firestore backend') ||
    message.includes('code=unavailable') ||
    message.includes('network error') ||
    message.includes('failed to fetch')
  );
}

/**
 * Safely determines whether the runtime appears to have network connectivity.
 * Defaults to true in non-browser environments or when navigator.onLine is unavailable.
 */
export function isBrowserOnline(nav: { onLine?: boolean } | undefined = typeof navigator !== 'undefined' ? navigator : undefined): boolean {
  if (!nav || typeof nav.onLine !== 'boolean') {
    return true;
  }
  return nav.onLine;
}

/**
 * Determines whether a product supports XXL sizing:
 * Only Boxy Tees (`Tees`) and Black Joggers (`Joggers` with a black base colorway)
 * carry S–XXL; all other silhouettes (Waffles, Hoodies, Distressed Boxy Hoodies,
 * and non-black Joggers) are S–XL.
 */
export function supportsXxlSize(
  product: Pick<Product, 'category' | 'color' | 'id' | 'name'>
): boolean {
  if (product.category === 'Tees') return true;
  if (product.category === 'Joggers') {
    const primaryColor = (product.color || '').split('/')[0].toLowerCase().trim();
    if (primaryColor.includes('grey') || primaryColor.includes('gray')) {
      return false;
    }
    return primaryColor.includes('black');
  }
  return false;
}

/**
 * Upgrades stale pre-update default prices stored in IndexedDB or Cloud Firestore
 * (`Distressed Boxy Hoodie`: 1499 -> 1999, `Joggers`: 1399 -> 1499) while preserving
 * any other custom prices edited in Admin.
 */
export function migrateLegacyCategoryPrice<T extends Product>(product: T): T {
  if (product.category === 'Distressed Boxy Hoodie' && product.price === 1499) {
    return { ...product, price: 1999 };
  }
  if (product.category === 'Joggers' && product.price === 1399) {
    return { ...product, price: 1499 };
  }
  return product;
}

/**
 * Normalizes cached/cloud product specs (prices, S-XL size caps, 350 GSM cotton terry
 * on Distressed Boxy Hoodies, and 360 GSM pure cotton on Joggers).
 */
export function migrateLegacyCatalogSpecs<T extends Product>(product: T): T {
  let next = migrateLegacyCategoryPrice(product);

  // Enforce S-XL on everything except Boxy Tees and Black Joggers
  if (!supportsXxlSize(next) && Array.isArray(next.sizes) && next.sizes.includes('XXL')) {
    const filteredSizes = next.sizes.filter((s) => s !== 'XXL');
    next = {
      ...next,
      sizes: filteredSizes.length > 0 ? filteredSizes : ['S', 'M', 'L', 'XL'],
    };
  }

  // Upgrade stale Distressed Boxy Hoodie 360 GSM copy to 350 GSM cotton terry
  if (next.category === 'Distressed Boxy Hoodie' && typeof next.description === 'string') {
    let desc = next.description;
    if (desc.includes('360 GSM')) {
      desc = desc.replace(/360 GSM/g, '350 GSM');
    }
    if (!/cotton terry/i.test(desc)) {
      desc = desc.replace(/350 GSM/i, '350 GSM cotton terry');
    }
    if (desc !== next.description) {
      next = { ...next, description: desc };
    }
  }

  // Upgrade stale Joggers fleece wording to 360 GSM pure cotton
  if (next.category === 'Joggers' && typeof next.description === 'string') {
    let desc = next.description;
    if (/fleece/i.test(desc)) {
      desc = desc
        .replace(/360 GSM heather grey heavyweight fleece/gi, '360 GSM pure cotton heather grey heavyweight')
        .replace(/360 GSM heather grey fleece/gi, '360 GSM pure cotton heather grey')
        .replace(/360 GSM heather grey cotton fleece/gi, '360 GSM pure cotton heather grey heavyweight')
        .replace(/360 GSM heavyweight fleece/gi, '360 GSM pure cotton heavyweight')
        .replace(/360 GSM pitch black fleece/gi, '360 GSM pure cotton pitch black')
        .replace(/cotton fleece/gi, 'pure cotton')
        .replace(/\bfleece\b/gi, 'pure cotton');
    } else if (desc.includes('360 GSM pitch black heavyweight') && !/pure cotton/i.test(desc)) {
      desc = desc.replace('360 GSM pitch black heavyweight', '360 GSM pure cotton pitch black heavyweight');
    }
    if (desc !== next.description) {
      next = { ...next, description: desc };
    }
  }

  return next;
}

/**
 * Merges static repository products with cloud Firestore overrides while
 * honoring deletion tombstones (`tag === '__DELETED__'` or `isDeleted === true`)
 * and excluding internal system config mirror docs.
 */
export function mergeCloudProducts(
  defaultProducts: Product[],
  cloudDocs: CloudProductRecord[],
  existingDeletedIds: Set<string>
): { products: Product[]; deletedIds: Set<string> } {
  const deletedIds = new Set<string>(existingDeletedIds);
  const visibleCloudDocs = cloudDocs.filter((item) => !isSystemConfigProduct(item));
  const sortedCloud = [...visibleCloudDocs].sort(
    (a, b) => (a.orderIndex ?? 9999) - (b.orderIndex ?? 9999)
  );

  for (const item of sortedCloud) {
    if (item.tag === '__DELETED__' || item.isDeleted) {
      deletedIds.add(item.id);
    }
  }

  const activeCloud = sortedCloud.filter(
    (item) => item.tag !== '__DELETED__' && !item.isDeleted
  );

  const merged = new Map<string, Product>();
  for (const prod of defaultProducts) {
    if (!deletedIds.has(prod.id)) {
      merged.set(prod.id, migrateLegacyCatalogSpecs(prod));
    }
  }

  for (const cloudItem of activeCloud) {
    if (!deletedIds.has(cloudItem.id)) {
      const existing = merged.get(cloudItem.id);
      const combined = existing ? { ...existing, ...cloudItem } : cloudItem;
      merged.set(cloudItem.id, migrateLegacyCatalogSpecs(combined));
    }
  }

  return {
    products: Array.from(merged.values()),
    deletedIds,
  };
}

/**
 * Builds a strict `store_products` Firestore document payload adhering to `isValidProduct`
 * in `firestore.rules` (only allowed fields, non-empty images/sizes, bounded orderIndex).
 */
export function buildFirestoreProductPayload(
  product: Product,
  orderIndex: number
): Record<string, unknown> {
  const safeImages =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images.slice(0, 20)
      : [product.image];
  const safeSizes =
    Array.isArray(product.sizes) && product.sizes.length > 0
      ? product.sizes.slice(0, 20)
      : ['S', 'M', 'L', 'XL'];

  const payload: Record<string, unknown> = {
    id: product.id,
    name: product.name,
    price: Number.isFinite(product.price) ? Math.max(0, product.price) : 0,
    image: product.image,
    images: safeImages,
    description: product.description || product.name,
    category: product.category,
    sizes: safeSizes,
    color: product.color || 'Pitch Black',
    orderIndex: Math.max(0, Math.min(100000, Math.floor(orderIndex))),
  };

  if (typeof product.tag === 'string') {
    payload.tag = product.tag.slice(0, 100);
  }

  return payload;
}

/**
 * Builds a strict `store_banners` Firestore document payload compatible with
 * the base `isValidBanner` validator in `firestore.rules`.
 */
export function buildFirestoreBannerPayload(
  banner: {
    id: string;
    categoryId: string;
    title: string;
    categoryName: string;
    gsm: string;
    coolLine: string;
    image: string;
    objectPosition: string;
  },
  orderIndex: number
): Record<string, unknown> {
  return {
    id: banner.id,
    categoryId: banner.categoryId,
    title: banner.title,
    categoryName: banner.categoryName ?? '',
    gsm: banner.gsm ?? '',
    coolLine: banner.coolLine ?? '',
    image: banner.image,
    objectPosition: banner.objectPosition ?? 'object-center',
    orderIndex: Math.max(0, Math.min(100000, Math.floor(orderIndex))),
  };
}

/**
 * Builds a strictly `isValidProduct`-compliant mirror document inside `store_products`
 * storing the curated Trending product ID list so Trending syncs to Cloud Firestore
 * immediately under existing `store_products` security rules.
 */
export function buildTrendingCloudMirrorPayload(
  productIds: string[],
  updatedAt: string = new Date().toISOString()
): Record<string, unknown> {
  const cleanIds: string[] = [];
  const seen = new Set<string>();
  for (const raw of productIds) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    cleanIds.push(trimmed);
    if (cleanIds.length >= 100) break;
  }

  // Respect `isValidString(data.description, 1, 5000)` strictly
  let serialized = JSON.stringify({ v: 1, productIds: cleanIds, updatedAt });
  while (serialized.length > 4900 && cleanIds.length > 0) {
    cleanIds.pop();
    serialized = JSON.stringify({ v: 1, productIds: cleanIds, updatedAt });
  }

  return {
    id: CLOUD_TRENDING_CONFIG_DOC_ID,
    name: '__SKAUNS_TRENDING_CONFIG__',
    price: 0,
    image: '/logo.png',
    images: ['/logo.png'],
    description: serialized,
    category: SYSTEM_CONFIG_CATEGORY,
    sizes: ['CONFIG'],
    color: SYSTEM_CONFIG_CATEGORY,
    tag: SYSTEM_TRENDING_TAG,
    orderIndex: 99999,
  };
}

/**
 * Extracts the curated Trending product IDs from a `store_products` snapshot if the
 * `__skauns_trending__` mirror document exists.
 */
export function extractTrendingFromCloudProducts(
  cloudDocs: CloudProductRecord[]
): TimestampedCloudValue<string[]> | null {
  const docItem = cloudDocs.find(
    (d) => d.id === CLOUD_TRENDING_CONFIG_DOC_ID || d.tag === SYSTEM_TRENDING_TAG
  );
  if (!docItem || typeof docItem.description !== 'string') return null;

  try {
    const parsed = JSON.parse(docItem.description) as {
      productIds?: unknown;
      updatedAt?: unknown;
    };
    if (!Array.isArray(parsed?.productIds)) return null;
    const clean = parsed.productIds
      .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      .map((id) => id.trim());
    const updatedAt = typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '';
    return { value: clean, updatedAt };
  } catch {
    return null;
  }
}

/**
 * Builds a strictly `isValidProduct`-compliant mirror document inside `store_products`
 * storing all per-category display sequences when the JSON fits under 4900 chars.
 * Returns `null` if the map exceeds 4900 chars (per-product `orderIndex` still stores full order).
 */
export function buildSectionOrdersCloudMirrorPayload(
  sectionOrders: Record<string, string[]>,
  updatedAt: string = new Date().toISOString()
): Record<string, unknown> | null {
  const cleanMap: Record<string, string[]> = {};
  for (const [rawCat, ids] of Object.entries(sectionOrders)) {
    const cat = rawCat.trim();
    if (!cat || !Array.isArray(ids)) continue;
    const seen = new Set<string>();
    const cleanIds: string[] = [];
    for (const rawId of ids) {
      if (typeof rawId !== 'string') continue;
      const trimmed = rawId.trim();
      if (!trimmed || seen.has(trimmed)) continue;
      seen.add(trimmed);
      cleanIds.push(trimmed);
    }
    if (cleanIds.length > 0) {
      cleanMap[cat] = cleanIds;
    }
  }

  const serialized = JSON.stringify({ v: 1, sectionOrders: cleanMap, updatedAt });
  if (serialized.length > 4900) {
    return null;
  }

  return {
    id: CLOUD_SECTION_ORDERS_CONFIG_DOC_ID,
    name: '__SKAUNS_SECTION_ORDERS_CONFIG__',
    price: 0,
    image: '/logo.png',
    images: ['/logo.png'],
    description: serialized,
    category: SYSTEM_CONFIG_CATEGORY,
    sizes: ['CONFIG'],
    color: SYSTEM_CONFIG_CATEGORY,
    tag: SYSTEM_SECTION_ORDERS_TAG,
    orderIndex: 99998,
  };
}

/**
 * Extracts per-category section orders from the `__skauns_section_orders__` mirror doc
 * inside `store_products`, if present.
 */
export function extractSectionOrdersFromCloudProducts(
  cloudDocs: CloudProductRecord[]
): TimestampedCloudValue<Record<string, string[]>> | null {
  const docItem = cloudDocs.find(
    (d) => d.id === CLOUD_SECTION_ORDERS_CONFIG_DOC_ID || d.tag === SYSTEM_SECTION_ORDERS_TAG
  );
  if (!docItem || typeof docItem.description !== 'string') return null;

  try {
    const parsed = JSON.parse(docItem.description) as {
      sectionOrders?: unknown;
      updatedAt?: unknown;
    };
    if (!parsed?.sectionOrders || typeof parsed.sectionOrders !== 'object' || Array.isArray(parsed.sectionOrders)) {
      return null;
    }
    const cleanMap: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(parsed.sectionOrders as Record<string, unknown>)) {
      const cat = k.trim();
      if (!cat || !Array.isArray(v)) continue;
      const cleanIds = v
        .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        .map((id) => id.trim());
      if (cleanIds.length > 0) {
        cleanMap[cat] = cleanIds;
      }
    }
    const updatedAt = typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '';
    return { value: cleanMap, updatedAt };
  } catch {
    return null;
  }
}

/**
 * Picks the fresher of two optional timestamped cloud values.
 * If only one exists, returns it; if both exist, compares ISO `updatedAt` strings.
 */
export function pickNewestCloudValue<T>(
  primary: TimestampedCloudValue<T> | null,
  mirror: TimestampedCloudValue<T> | null
): TimestampedCloudValue<T> | null {
  if (primary && !mirror) return primary;
  if (!primary && mirror) return mirror;
  if (!primary && !mirror) return null;
  if (!primary!.updatedAt && mirror!.updatedAt) return mirror;
  if (primary!.updatedAt && !mirror!.updatedAt) return primary;
  return mirror!.updatedAt > primary!.updatedAt ? mirror : primary;
}

/**
 * Derives per-category product sequences from `store_products` documents that carry
 * explicit numeric `orderIndex` values. Allows full category ordering to sync via
 * Cloud Firestore even when `store_section_orders` rules have not been published yet.
 */
export function deriveSectionOrdersFromCloudProducts(
  cloudDocs: CloudProductRecord[],
  activeProducts: Product[]
): Record<string, string[]> {
  const activeByCat = new Map<string, Product[]>();
  for (const prod of activeProducts) {
    const list = activeByCat.get(prod.category) ?? [];
    list.push(prod);
    activeByCat.set(prod.category, list);
  }

  const orderedCloudByCat = new Map<string, CloudProductRecord[]>();
  for (const docItem of cloudDocs) {
    if (isSystemConfigProduct(docItem)) continue;
    if (docItem.tag === '__DELETED__' || docItem.isDeleted) continue;
    if (typeof docItem.orderIndex !== 'number' || !Number.isFinite(docItem.orderIndex)) continue;
    if (!docItem.category || !docItem.id) continue;
    const list = orderedCloudByCat.get(docItem.category) ?? [];
    list.push(docItem);
    orderedCloudByCat.set(docItem.category, list);
  }

  const derived: Record<string, string[]> = {};
  for (const [catId, cloudCatDocs] of orderedCloudByCat.entries()) {
    const catProducts = activeByCat.get(catId);
    if (!catProducts || catProducts.length === 0) continue;

    const activeIds = new Set(catProducts.map((p) => p.id));
    const sortedIds = [...cloudCatDocs]
      .filter((d) => activeIds.has(d.id))
      .sort((a, b) => (a.orderIndex ?? 99999) - (b.orderIndex ?? 99999))
      .map((d) => d.id);

    if (sortedIds.length === 0) continue;

    const placed = new Set<string>();
    const fullIds: string[] = [];
    for (const id of sortedIds) {
      if (!placed.has(id)) {
        fullIds.push(id);
        placed.add(id);
      }
    }
    for (const prod of catProducts) {
      if (!placed.has(prod.id)) {
        fullIds.push(prod.id);
        placed.add(prod.id);
      }
    }

    const defaultIds = catProducts.map((p) => p.id);
    const hasCustomSequence =
      fullIds.length === defaultIds.length &&
      fullIds.some((id, idx) => id !== defaultIds[idx]);

    if (hasCustomSequence || sortedIds.length === catProducts.length) {
      derived[catId] = fullIds;
    }
  }

  return derived;
}
