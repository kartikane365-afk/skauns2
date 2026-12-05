import test from 'node:test';
import assert from 'node:assert/strict';
import type { Product } from '../data/products';
import {
  getOrderedCategoryProducts,
  setSectionFirstProduct,
  moveSectionProduct,
  reorderSectionProductToIndex,
  clearSectionOrder,
  normalizeSectionOrdersMap,
  applySectionOrdersToCatalog,
  formatOrdinal,
  buildSequenceFromPicks,
} from './sectionOrderHelper';

const mockProducts: Product[] = [
  {
    id: 'tee-1',
    name: 'Tee One',
    price: 1099,
    image: '/a.jpg',
    description: 'd1',
    category: 'Tees',
    sizes: ['M', 'L'],
    color: 'Black',
  },
  {
    id: 'tee-2',
    name: 'Tee Two',
    price: 1099,
    image: '/b.jpg',
    description: 'd2',
    category: 'Tees',
    sizes: ['M', 'L'],
    color: 'Bone',
  },
  {
    id: 'tee-3',
    name: 'Tee Three',
    price: 1099,
    image: '/c.jpg',
    description: 'd3',
    category: 'Tees',
    sizes: ['M', 'L'],
    color: 'Black',
  },
  {
    id: 'waffle-1',
    name: 'Waffle One',
    price: 1299,
    image: '/w1.jpg',
    description: 'w1',
    category: 'Waffles',
    sizes: ['M', 'L'],
    color: 'Black',
  },
  {
    id: 'waffle-2',
    name: 'Waffle Two',
    price: 1299,
    image: '/w2.jpg',
    description: 'w2',
    category: 'Waffles',
    sizes: ['M', 'L'],
    color: 'Bone',
  },
];

test('getOrderedCategoryProducts preserves default catalog order when no section override exists', () => {
  const ordered = getOrderedCategoryProducts('Tees', mockProducts, {});
  assert.deepEqual(
    ordered.map((p) => p.id),
    ['tee-1', 'tee-2', 'tee-3']
  );
});

test('setSectionFirstProduct puts chosen product at index 0 and preserves other sections', () => {
  const next = setSectionFirstProduct({}, 'Tees', 'tee-3', mockProducts);
  assert.deepEqual(next.Tees, ['tee-3', 'tee-1', 'tee-2']);

  const orderedTees = getOrderedCategoryProducts('Tees', mockProducts, next);
  assert.equal(orderedTees[0].id, 'tee-3');
  assert.deepEqual(
    orderedTees.map((p) => p.id),
    ['tee-3', 'tee-1', 'tee-2']
  );

  // Waffles untouched
  assert.deepEqual(
    getOrderedCategoryProducts('Waffles', mockProducts, next).map((p) => p.id),
    ['waffle-1', 'waffle-2']
  );
});

test('getOrderedCategoryProducts appends newly added products not yet in saved order', () => {
  const partialOrders = { Tees: ['tee-2'] };
  const ordered = getOrderedCategoryProducts('Tees', mockProducts, partialOrders);
  assert.deepEqual(
    ordered.map((p) => p.id),
    ['tee-2', 'tee-1', 'tee-3']
  );
});

test('moveSectionProduct and reorderSectionProductToIndex adjust positions accurately', () => {
  let orders = setSectionFirstProduct({}, 'Tees', 'tee-3', mockProducts);
  orders = moveSectionProduct(orders, 'Tees', 'tee-2', 'up', mockProducts);
  assert.deepEqual(orders.Tees, ['tee-3', 'tee-2', 'tee-1']);

  orders = moveSectionProduct(orders, 'Tees', 'tee-1', 'top', mockProducts);
  assert.deepEqual(orders.Tees, ['tee-1', 'tee-3', 'tee-2']);

  orders = reorderSectionProductToIndex(orders, 'Tees', 'tee-1', 99, mockProducts);
  assert.deepEqual(orders.Tees, ['tee-3', 'tee-2', 'tee-1']);
});

test('clearSectionOrder restores default order and normalizeSectionOrdersMap cleans malformed data', () => {
  const normalized = normalizeSectionOrdersMap({
    Tees: ['tee-2', 'tee-2', '', 42, 'tee-1'],
    Empty: [],
  });
  assert.deepEqual(normalized, { Tees: ['tee-2', 'tee-1'] });

  const cleared = clearSectionOrder(normalized, 'Tees');
  assert.deepEqual(cleared, {});
});

test('applySectionOrdersToCatalog orders products within each category respecting sectionOrders', () => {
  const orders = {
    Tees: ['tee-3', 'tee-1', 'tee-2'],
    Waffles: ['waffle-2', 'waffle-1'],
  };
  const reordered = applySectionOrdersToCatalog(mockProducts, orders);
  assert.deepEqual(
    reordered.filter((p) => p.category === 'Tees').map((p) => p.id),
    ['tee-3', 'tee-1', 'tee-2']
  );
  assert.deepEqual(
    reordered.filter((p) => p.category === 'Waffles').map((p) => p.id),
    ['waffle-2', 'waffle-1']
  );
});

test('formatOrdinal produces accurate 1st, 2nd, 3rd, 4th, 11th, 21st labels', () => {
  assert.equal(formatOrdinal(1), '1st');
  assert.equal(formatOrdinal(2), '2nd');
  assert.equal(formatOrdinal(3), '3rd');
  assert.equal(formatOrdinal(4), '4th');
  assert.equal(formatOrdinal(11), '11th');
  assert.equal(formatOrdinal(12), '12th');
  assert.equal(formatOrdinal(13), '13th');
  assert.equal(formatOrdinal(21), '21st');
  assert.equal(formatOrdinal(22), '22nd');
  assert.equal(formatOrdinal(23), '23rd');
});

test('buildSequenceFromPicks orders picked items 1st-2nd-3rd and appends remaining items cleanly', () => {
  assert.deepEqual(
    buildSequenceFromPicks(['tee-3', 'tee-1'], ['tee-1', 'tee-2', 'tee-3']),
    ['tee-3', 'tee-1', 'tee-2']
  );
  assert.deepEqual(
    buildSequenceFromPicks(['tee-2', 'tee-2', 'invalid'], ['tee-1', 'tee-2', 'tee-3']),
    ['tee-2', 'tee-1', 'tee-3']
  );
});
