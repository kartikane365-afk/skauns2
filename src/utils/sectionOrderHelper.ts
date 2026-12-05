import type { Product } from '../data/products';
import type { MoveDirection } from './trendingHelper';

export type SectionProductOrders = Record<string, string[]>;

export function normalizeSectionOrderIds(ids: unknown): string[] {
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

export function normalizeSectionOrdersMap(raw: unknown): SectionProductOrders {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: SectionProductOrders = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = key.trim();
    if (!cleanKey) continue;
    const normalizedIds = normalizeSectionOrderIds(val);
    if (normalizedIds.length > 0) {
      result[cleanKey] = normalizedIds;
    }
  }
  return result;
}

export function getOrderedCategoryProducts(
  categoryId: string,
  products: Product[],
  sectionOrders: SectionProductOrders
): Product[] {
  const catProducts = products.filter((p) => p.category === categoryId);
  if (catProducts.length === 0) return [];

  const orderIds = sectionOrders[categoryId];
  if (!orderIds || orderIds.length === 0) return catProducts;

  const byId = new Map<string, Product>();
  for (const p of catProducts) {
    byId.set(p.id, p);
  }

  const ordered: Product[] = [];
  const placed = new Set<string>();

  for (const id of orderIds) {
    const match = byId.get(id);
    if (match && !placed.has(id)) {
      ordered.push(match);
      placed.add(id);
    }
  }

  for (const p of catProducts) {
    if (!placed.has(p.id)) {
      ordered.push(p);
      placed.add(p.id);
    }
  }

  return ordered;
}

export function buildCompleteSectionIds(
  categoryId: string,
  products: Product[],
  sectionOrders: SectionProductOrders
): string[] {
  return getOrderedCategoryProducts(categoryId, products, sectionOrders).map((p) => p.id);
}

export function setSectionFirstProduct(
  sectionOrders: SectionProductOrders,
  categoryId: string,
  productId: string,
  products: Product[]
): SectionProductOrders {
  const currentIds = buildCompleteSectionIds(categoryId, products, sectionOrders);
  if (currentIds.length === 0) return sectionOrders;
  if (!currentIds.includes(productId)) return sectionOrders;

  const nextIds = [productId, ...currentIds.filter((id) => id !== productId)];
  return {
    ...sectionOrders,
    [categoryId]: nextIds,
  };
}

export function moveSectionProduct(
  sectionOrders: SectionProductOrders,
  categoryId: string,
  productId: string,
  direction: MoveDirection,
  products: Product[]
): SectionProductOrders {
  const list = [...buildCompleteSectionIds(categoryId, products, sectionOrders)];
  const idx = list.indexOf(productId);
  if (idx === -1) return sectionOrders;

  let targetIdx = idx;
  if (direction === 'up') targetIdx = Math.max(0, idx - 1);
  else if (direction === 'down') targetIdx = Math.min(list.length - 1, idx + 1);
  else if (direction === 'top') targetIdx = 0;
  else if (direction === 'bottom') targetIdx = list.length - 1;

  if (targetIdx === idx) {
    return { ...sectionOrders, [categoryId]: list };
  }

  const [moved] = list.splice(idx, 1);
  list.splice(targetIdx, 0, moved);
  return {
    ...sectionOrders,
    [categoryId]: list,
  };
}

export function reorderSectionProductToIndex(
  sectionOrders: SectionProductOrders,
  categoryId: string,
  productId: string,
  targetIndex: number,
  products: Product[]
): SectionProductOrders {
  const list = [...buildCompleteSectionIds(categoryId, products, sectionOrders)];
  const currentIndex = list.indexOf(productId);
  if (currentIndex === -1) return sectionOrders;

  const clampedTarget = Math.max(0, Math.min(list.length - 1, Math.floor(targetIndex)));
  if (clampedTarget === currentIndex) {
    return { ...sectionOrders, [categoryId]: list };
  }

  const [moved] = list.splice(currentIndex, 1);
  list.splice(clampedTarget, 0, moved);
  return {
    ...sectionOrders,
    [categoryId]: list,
  };
}

export function clearSectionOrder(
  sectionOrders: SectionProductOrders,
  categoryId: string
): SectionProductOrders {
  if (!(categoryId in sectionOrders)) return sectionOrders;
  const next = { ...sectionOrders };
  delete next[categoryId];
  return next;
}

export function applySectionOrdersToCatalog(
  products: Product[],
  sectionOrders: SectionProductOrders
): Product[] {
  const rankByCat = new Map<string, Map<string, number>>();
  for (const [catId, ids] of Object.entries(sectionOrders)) {
    const map = new Map<string, number>();
    ids.forEach((id, idx) => map.set(id, idx));
    rankByCat.set(catId, map);
  }

  return [...products]
    .map((p, originalIdx) => ({ p, originalIdx }))
    .sort((a, b) => {
      if (a.p.category === b.p.category) {
        const ranks = rankByCat.get(a.p.category);
        if (ranks) {
          const rA = ranks.get(a.p.id) ?? Number.MAX_SAFE_INTEGER;
          const rB = ranks.get(b.p.id) ?? Number.MAX_SAFE_INTEGER;
          if (rA !== rB) return rA - rB;
        }
      }
      return a.originalIdx - b.originalIdx;
    })
    .map((entry) => entry.p);
}

/**
 * Formats a 1-based rank into an English ordinal string (1 -> "1st", 2 -> "2nd", 3 -> "3rd", 11 -> "11th", 21 -> "21st").
 */
export function formatOrdinal(rank: number): string {
  const n = Math.max(1, Math.floor(rank));
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/**
 * Combines user-picked product IDs (chosen in 1st, 2nd, 3rd... order) with any
 * remaining products in the category so the returned array always represents a complete sequence.
 */
export function buildSequenceFromPicks(
  pickedIds: string[],
  allCategoryProductIds: string[]
): string[] {
  const validSet = new Set(allCategoryProductIds);
  const placed = new Set<string>();
  const result: string[] = [];

  for (const id of pickedIds) {
    if (validSet.has(id) && !placed.has(id)) {
      result.push(id);
      placed.add(id);
    }
  }

  for (const id of allCategoryProductIds) {
    if (!placed.has(id)) {
      result.push(id);
      placed.add(id);
    }
  }

  return result;
}
