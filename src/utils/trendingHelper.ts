import type { Product } from '../data/products';

export const DEFAULT_TRENDING_PRODUCT_IDS: string[] = [
  'gothic-archangel',
  'waffle-sacred-blade-black',
  'hoodie-cathedral-spires-needlepoint',
  'cybersigil-bio-spine',
  'waffle-crimson-cross-seraph',
  'hoodie-bronze-gargoyle-heart',
  'crimson-fallen-angel',
  'hoodie-hellhound-cerberus',
];

export type MoveDirection = 'up' | 'down' | 'top' | 'bottom';

export function normalizeTrendingIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const raw of ids) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    clean.push(trimmed);
  }
  return clean;
}

export function resolveTrendingProducts(trendingIds: string[], products: Product[]): Product[] {
  const byId = new Map<string, Product>();
  for (const product of products) {
    byId.set(product.id, product);
  }
  const seen = new Set<string>();
  const resolved: Product[] = [];
  for (const id of trendingIds) {
    if (seen.has(id)) continue;
    const match = byId.get(id);
    if (match) {
      seen.add(id);
      resolved.push(match);
    }
  }
  return resolved;
}

export function toggleTrendingProduct(trendingIds: string[], productId: string): string[] {
  const normalized = normalizeTrendingIds(trendingIds);
  if (normalized.includes(productId)) {
    return normalized.filter((id) => id !== productId);
  }
  return [...normalized, productId];
}

export function moveTrendingProduct(
  trendingIds: string[],
  productId: string,
  direction: MoveDirection
): string[] {
  const list = [...normalizeTrendingIds(trendingIds)];
  const idx = list.indexOf(productId);
  if (idx === -1) return list;

  let targetIdx = idx;
  if (direction === 'up') targetIdx = Math.max(0, idx - 1);
  else if (direction === 'down') targetIdx = Math.min(list.length - 1, idx + 1);
  else if (direction === 'top') targetIdx = 0;
  else if (direction === 'bottom') targetIdx = list.length - 1;

  if (targetIdx === idx) return list;
  const [moved] = list.splice(idx, 1);
  list.splice(targetIdx, 0, moved);
  return list;
}

export function reorderTrendingProductToIndex(
  trendingIds: string[],
  productId: string,
  targetIndex: number
): string[] {
  const list = [...normalizeTrendingIds(trendingIds)];
  const currentIndex = list.indexOf(productId);
  if (currentIndex === -1) return list;
  const clampedTarget = Math.max(0, Math.min(list.length - 1, Math.floor(targetIndex)));
  if (clampedTarget === currentIndex) return list;
  const [moved] = list.splice(currentIndex, 1);
  list.splice(clampedTarget, 0, moved);
  return list;
}
