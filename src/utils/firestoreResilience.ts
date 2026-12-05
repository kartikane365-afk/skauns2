import type { Product } from '../data/products';

export interface CloudProductRecord extends Product {
  orderIndex?: number;
  isDeleted?: boolean;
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
 * Merges static repository products with cloud Firestore overrides while
 * honoring deletion tombstones (`tag === '__DELETED__'` or `isDeleted === true`).
 */
export function mergeCloudProducts(
  defaultProducts: Product[],
  cloudDocs: CloudProductRecord[],
  existingDeletedIds: Set<string>
): { products: Product[]; deletedIds: Set<string> } {
  const deletedIds = new Set<string>(existingDeletedIds);
  const sortedCloud = [...cloudDocs].sort(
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
      merged.set(prod.id, prod);
    }
  }

  for (const cloudItem of activeCloud) {
    if (!deletedIds.has(cloudItem.id)) {
      const existing = merged.get(cloudItem.id);
      merged.set(cloudItem.id, existing ? { ...existing, ...cloudItem } : cloudItem);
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
