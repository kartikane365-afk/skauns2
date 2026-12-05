import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFirestoreProductPayload,
  deriveSectionOrdersFromCloudProducts,
  isBrowserOnline,
  isFirestoreUnavailableError,
  mergeCloudProducts,
} from './firestoreResilience';
import type { Product } from '../data/products';

const makeProduct = (id: string, overrides: Partial<Product> = {}): Product => ({
  id,
  name: `Piece ${id}`,
  price: 1299,
  image: `/img/${id}.png`,
  images: [`/img/${id}.png`],
  description: 'Heavyweight cut',
  category: 'Waffles',
  sizes: ['S', 'M', 'L'],
  color: 'Pitch Black',
  ...overrides,
});

test('isFirestoreUnavailableError detects unavailable codes and offline messages', () => {
  assert.equal(isFirestoreUnavailableError({ code: 'unavailable' }), true);
  assert.equal(isFirestoreUnavailableError({ code: 'firestore/unavailable' }), true);
  assert.equal(
    isFirestoreUnavailableError(
      new Error('FirebaseError: [code=unavailable]: The operation could not be completed')
    ),
    true
  );
  assert.equal(
    isFirestoreUnavailableError(
      new Error('Failed to get document because the client is offline.')
    ),
    true
  );
  assert.equal(
    isFirestoreUnavailableError(new Error('Could not reach Cloud Firestore backend.')),
    true
  );
  assert.equal(isFirestoreUnavailableError({ code: 'permission-denied' }), false);
  assert.equal(isFirestoreUnavailableError(null), false);
});

test('isBrowserOnline respects navigator.onLine and defaults to true when unavailable', () => {
  assert.equal(isBrowserOnline({ onLine: true }), true);
  assert.equal(isBrowserOnline({ onLine: false }), false);
  assert.equal(isBrowserOnline(undefined), true);
  assert.equal(isBrowserOnline({}), true);
});

test('mergeCloudProducts merges overrides, preserves order, and honors deletion tombstones', () => {
  const defaults = [makeProduct('a', { price: 1099 }), makeProduct('b'), makeProduct('c')];
  const cloud = [
    { ...makeProduct('a', { price: 1499 }), orderIndex: 1 },
    { ...makeProduct('b', { tag: '__DELETED__' }), orderIndex: 2 },
    { ...makeProduct('d', { name: 'Cloud Only' }), orderIndex: 0 },
  ];

  const { products, deletedIds } = mergeCloudProducts(defaults, cloud, new Set(['c']));

  assert.equal(deletedIds.has('b'), true);
  assert.equal(deletedIds.has('c'), true);
  assert.deepEqual(
    products.map((p) => p.id),
    ['a', 'd']
  );
  assert.equal(products.find((p) => p.id === 'a')?.price, 1499);
  assert.equal(products.find((p) => p.id === 'd')?.name, 'Cloud Only');
});

test('deriveSectionOrdersFromCloudProducts reconstructs exact 1st-2nd-3rd sequence from store_products orderIndex', () => {
  const active = [
    makeProduct('t1', { category: 'Tees' }),
    makeProduct('t2', { category: 'Tees' }),
    makeProduct('t3', { category: 'Tees' }),
    makeProduct('t4', { category: 'Tees' }),
  ];
  const cloud = [
    { ...active[2], orderIndex: 0 },
    { ...active[0], orderIndex: 1 },
    { ...active[3], orderIndex: 2 },
    { ...active[1], orderIndex: 3 },
  ];

  const derived = deriveSectionOrdersFromCloudProducts(cloud, active);
  assert.deepEqual(derived.Tees, ['t3', 't1', 't4', 't2']);
});

test('buildFirestoreProductPayload produces strictly valid store_products fields with orderIndex', () => {
  const raw = { ...makeProduct('t1', { category: 'Tees', images: undefined }), extraField: 'nope' } as Product;
  const payload = buildFirestoreProductPayload(raw, 2);
  assert.equal(payload.id, 't1');
  assert.equal(payload.orderIndex, 2);
  assert.deepEqual(payload.images, ['/img/t1.png']);
  assert.equal('extraField' in payload, false);
});
