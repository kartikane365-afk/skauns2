import type { Product } from '../data/products';

export interface HomeCategoryItem {
  id: string;
  label: string;
  spec: string;
  to: string;
  image: string;
  alt: string;
  matchCategory: (category: string) => boolean;
}

export const CANONICAL_CATEGORY_ORDER: readonly string[] = [
  'Waffles',
  'Distressed Boxy Hoodie',
  'Hoodies',
  'Joggers',
  'Tees',
];

export function sortCategoriesByCanonicalOrder<T extends { id: string; orderIndex?: number }>(
  categories: T[]
): T[] {
  const rankMap = new Map<string, number>(
    CANONICAL_CATEGORY_ORDER.map((id, idx) => [id.toLowerCase(), idx])
  );
  return [...categories]
    .sort((a, b) => {
      const rankA = rankMap.get(a.id.toLowerCase());
      const rankB = rankMap.get(b.id.toLowerCase());
      if (rankA !== undefined && rankB !== undefined) return rankA - rankB;
      if (rankA !== undefined) return -1;
      if (rankB !== undefined) return 1;
      return (a.orderIndex ?? 999) - (b.orderIndex ?? 999);
    })
    .map((cat, idx) => ({ ...cat, orderIndex: idx }));
}

export const HOME_CATEGORY_CIRCLES: HomeCategoryItem[] = [
  {
    id: 'Waffles',
    label: 'Waffle',
    spec: '240 GSM Knit',
    to: '/collection?category=Waffles',
    image: '/assets/aistudio/image_b7d05d71.png',
    alt: 'Waffle knit long-sleeve technical illustration',
    matchCategory: (cat) => cat.toLowerCase().includes('waffle'),
  },
  {
    id: 'Distressed Boxy Hoodie',
    label: 'Distressed Boxy Hoodie',
    spec: '350 GSM Distressed',
    to: '/collection?category=Distressed%20Boxy%20Hoodie',
    image: '/assets/aistudio/image_3a4e32e0.png',
    alt: 'Distressed boxy heavyweight hoodie technical illustration',
    matchCategory: (cat) => cat.toLowerCase().includes('distressed'),
  },
  {
    id: 'Hoodies',
    label: 'Hoodie',
    spec: '360 GSM Pure Cotton',
    to: '/collection?category=Hoodies',
    image: '/assets/aistudio/image_bb78421a.png',
    alt: 'Heavyweight pullover hoodie technical illustration',
    matchCategory: (cat) =>
      cat.toLowerCase().includes('hoodie') && !cat.toLowerCase().includes('distressed'),
  },
  {
    id: 'Joggers',
    label: 'Jogger',
    spec: '360 GSM Pure Cotton',
    to: '/collection?category=Joggers',
    image: '/assets/aistudio/image_de2420f5.png',
    alt: 'Heavyweight drawstring jogger pants technical illustration',
    matchCategory: (cat) => cat.toLowerCase().includes('jogger'),
  },
  {
    id: 'Tees',
    label: 'Boxy Tee',
    spec: '240 GSM Boxy',
    to: '/collection?category=Tees',
    image: '/assets/aistudio/image_6a48582e.png',
    alt: 'Boxy heavyweight T-shirt technical illustration',
    matchCategory: (cat) => cat.toLowerCase().includes('tee') || cat.toLowerCase().includes('tshirt'),
  },
];

export function countProductsForHomeCategory(item: HomeCategoryItem, products: Product[]): number {
  return products.filter((p) => item.matchCategory(p.category)).length;
}

const CATEGORY_ALIASES: Record<string, string> = {
  waffle: 'Waffles',
  waffles: 'Waffles',
  tee: 'Tees',
  tees: 'Tees',
  tshirt: 'Tees',
  tshirts: 'Tees',
  't-shirt': 'Tees',
  't-shirts': 'Tees',
  hoodie: 'Hoodies',
  hoodies: 'Hoodies',
  jogger: 'Joggers',
  joggers: 'Joggers',
  distressed: 'Distressed Boxy Hoodie',
  'distressed hoodie': 'Distressed Boxy Hoodie',
  'distressed hoodies': 'Distressed Boxy Hoodie',
  'distressed boxy hoodie': 'Distressed Boxy Hoodie',
  'distressed-boxy-hoodie': 'Distressed Boxy Hoodie',
  'distressed-hoodie': 'Distressed Boxy Hoodie',
  specials: 'Distressed Boxy Hoodie',
};

export function resolveCategoryParam(
  catParam: string | null,
  storeCategories: Array<{ id: string; name: string }>
): string {
  if (!catParam) return 'All';
  const lower = catParam.trim().toLowerCase();
  if (!lower || lower === 'all') return 'All';

  const matchedStore = storeCategories.find(
    (c) => c.id.toLowerCase() === lower || c.name.toLowerCase() === lower
  );
  if (matchedStore) return matchedStore.id;

  const aliasTarget = CATEGORY_ALIASES[lower];
  if (aliasTarget) {
    const storeAlias = storeCategories.find((c) => c.id.toLowerCase() === aliasTarget.toLowerCase());
    return storeAlias ? storeAlias.id : aliasTarget;
  }

  return 'All';
}
