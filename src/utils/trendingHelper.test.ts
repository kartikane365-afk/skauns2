import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TRENDING_PRODUCT_IDS,
  normalizeTrendingIds,
  resolveTrendingProducts,
  toggleTrendingProduct,
  moveTrendingProduct,
  reorderTrendingProductToIndex,
} from './trendingHelper';
import type { Product } from '../data/products';

const mockCatalog = [
  { id: 'cybersigil-bio-spine', name: 'Bio Spine' },
  { id: 'gothic-archangel', name: 'Archangel' },
  { id: 'waffle-sacred-blade-black', name: 'Sacred Blade' },
  { id: 'hoodie-cathedral-spires-needlepoint', name: 'Cathedral Hoodie' },
] as Product[];

test('resolveTrendingProducts respects exact trendingIds sequence and skips missing products', () => {
  const ordered = resolveTrendingProducts(
    ['hoodie-cathedral-spires-needlepoint', 'deleted-sku', 'gothic-archangel', 'gothic-archangel'],
    mockCatalog
  );
  assert.deepEqual(
    ordered.map((p) => p.id),
    ['hoodie-cathedral-spires-needlepoint', 'gothic-archangel']
  );
});

test('toggleTrendingProduct adds and removes products cleanly without duplicates', () => {
  const initial = ['cybersigil-bio-spine', 'gothic-archangel'];
  assert.deepEqual(toggleTrendingProduct(initial, 'waffle-sacred-blade-black'), [
    'cybersigil-bio-spine',
    'gothic-archangel',
    'waffle-sacred-blade-black',
  ]);
  assert.deepEqual(toggleTrendingProduct(initial, 'cybersigil-bio-spine'), ['gothic-archangel']);
});

test('moveTrendingProduct shifts items up, down, top, and bottom accurately', () => {
  const seq = ['a', 'b', 'c', 'd'];
  assert.deepEqual(moveTrendingProduct(seq, 'c', 'up'), ['a', 'c', 'b', 'd']);
  assert.deepEqual(moveTrendingProduct(seq, 'b', 'down'), ['a', 'c', 'b', 'd']);
  assert.deepEqual(moveTrendingProduct(seq, 'd', 'top'), ['d', 'a', 'b', 'c']);
  assert.deepEqual(moveTrendingProduct(seq, 'a', 'bottom'), ['b', 'c', 'd', 'a']);
  assert.deepEqual(moveTrendingProduct(seq, 'a', 'up'), ['a', 'b', 'c', 'd']);
});

test('reorderTrendingProductToIndex jumps directly to target index and clamps bounds', () => {
  const seq = ['a', 'b', 'c', 'd'];
  assert.deepEqual(reorderTrendingProductToIndex(seq, 'd', 1), ['a', 'd', 'b', 'c']);
  assert.deepEqual(reorderTrendingProductToIndex(seq, 'a', 99), ['b', 'c', 'd', 'a']);
  assert.deepEqual(reorderTrendingProductToIndex(seq, 'c', -5), ['c', 'a', 'b', 'd']);
});

test('normalizeTrendingIds strips invalid entries and deduplicates', () => {
  assert.deepEqual(normalizeTrendingIds([' x ', '', null, 'x', 'y', 123]), ['x', 'y']);
  assert.ok(DEFAULT_TRENDING_PRODUCT_IDS.length >= 6);
});
