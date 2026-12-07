import test from 'node:test';
import assert from 'node:assert/strict';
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
  isSystemConfigProduct,
  mergeCloudProducts,
  migrateLegacyCatalogSpecs,
  migrateLegacyCategoryPrice,
  pickNewestCloudValue,
  supportsXxlSize,
  type CloudProductRecord,
} from './firestoreResilience';
import { products as liveCatalogProducts, type Product } from '../data/products';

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

test('mergeCloudProducts merges overrides, preserves order, honors tombstones, and hides system config docs', () => {
  const defaults = [makeProduct('a', { price: 1099 }), makeProduct('b'), makeProduct('c')];
  const trendingMirror = buildTrendingCloudMirrorPayload(['a'], '2026-12-05T10:00:00.000Z') as unknown as CloudProductRecord;
  const sectionMirror = buildSectionOrdersCloudMirrorPayload(
    { Waffles: ['a'] },
    '2026-12-05T10:00:00.000Z'
  ) as unknown as CloudProductRecord;

  const cloud = [
    { ...makeProduct('a', { price: 1499 }), orderIndex: 1 },
    { ...makeProduct('b', { tag: '__DELETED__' }), orderIndex: 2 },
    { ...makeProduct('d', { name: 'Cloud Only' }), orderIndex: 0 },
    trendingMirror,
    sectionMirror,
  ];

  const { products, deletedIds } = mergeCloudProducts(defaults, cloud, new Set(['c']));

  assert.equal(deletedIds.has('b'), true);
  assert.equal(deletedIds.has('c'), true);
  assert.deepEqual(
    products.map((p) => p.id),
    ['a', 'd']
  );
  assert.equal(products.some((p) => isSystemConfigProduct(p)), false);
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

test('trending cloud mirror builds strictly valid store_products doc and round-trips cleanly', () => {
  const payload = buildTrendingCloudMirrorPayload(
    ['waffle-1', 'hoodie-2', 'waffle-1', '  jogger-3  '],
    '2026-12-05T12:00:00.000Z'
  );
  assert.equal(payload.id, CLOUD_TRENDING_CONFIG_DOC_ID);
  assert.equal(/^__.*__$/.test(String(payload.id)), false, 'Document ID must not match reserved Firestore pattern');
  assert.equal(payload.price, 0);
  assert.equal(payload.image, '/logo.png');
  assert.deepEqual(payload.images, ['/logo.png']);
  assert.equal(typeof payload.description, 'string');
  assert.equal((payload.description as string).length <= 5000, true);

  const allowedKeys = new Set([
    'id', 'name', 'price', 'image', 'images', 'description',
    'category', 'sizes', 'color', 'tag', 'orderIndex',
  ]);
  for (const key of Object.keys(payload)) {
    assert.equal(allowedKeys.has(key), true, `Unexpected field ${key}`);
  }

  const extracted = extractTrendingFromCloudProducts([
    makeProduct('waffle-1'),
    payload as unknown as CloudProductRecord,
  ]);
  assert.deepEqual(extracted, {
    value: ['waffle-1', 'hoodie-2', 'jogger-3'],
    updatedAt: '2026-12-05T12:00:00.000Z',
  });
});

test('section orders cloud mirror builds strictly valid store_products doc and round-trips cleanly', () => {
  const payload = buildSectionOrdersCloudMirrorPayload(
    {
      Waffles: ['w2', 'w1', 'w2'],
      'Distressed Boxy Hoodie': ['d1', 'd3', 'd2'],
    },
    '2026-12-05T12:30:00.000Z'
  );
  assert.ok(payload);
  assert.equal(payload.id, CLOUD_SECTION_ORDERS_CONFIG_DOC_ID);
  assert.equal(/^__.*__$/.test(String(payload.id)), false, 'Document ID must not match reserved Firestore pattern');

  const extracted = extractSectionOrdersFromCloudProducts([
    makeProduct('w1'),
    payload as unknown as CloudProductRecord,
  ]);
  assert.deepEqual(extracted, {
    value: {
      Waffles: ['w2', 'w1'],
      'Distressed Boxy Hoodie': ['d1', 'd3', 'd2'],
    },
    updatedAt: '2026-12-05T12:30:00.000Z',
  });
});

test('pickNewestCloudValue selects the freshest timestamped source', () => {
  const older = { value: ['a'], updatedAt: '2026-12-05T09:00:00.000Z' };
  const newer = { value: ['b'], updatedAt: '2026-12-05T11:00:00.000Z' };
  assert.deepEqual(pickNewestCloudValue(older, newer), newer);
  assert.deepEqual(pickNewestCloudValue(newer, older), newer);
  assert.deepEqual(pickNewestCloudValue(null, older), older);
  assert.deepEqual(pickNewestCloudValue(older, null), older);
  assert.equal(pickNewestCloudValue(null, null), null);
});

test('buildFirestoreBannerPayload restricts fields to base isValidBanner schema', () => {
  const payload = buildFirestoreBannerPayload(
    {
      id: 'banner-waffles',
      categoryId: 'Waffles',
      title: 'WAFFLE',
      categoryName: 'Cotton Blend Knit',
      gsm: '240 GSM',
      coolLine: 'Heavyweight knit',
      image: '/banners/waffle.png',
      objectPosition: 'object-center',
    },
    0
  );
  assert.deepEqual(Object.keys(payload).sort(), [
    'categoryId',
    'categoryName',
    'coolLine',
    'gsm',
    'id',
    'image',
    'objectPosition',
    'orderIndex',
    'title',
  ]);
});

test('migrateLegacyCategoryPrice upgrades stale Distressed Boxy Hoodie (1499->1999) and Joggers (1399->1499) while preserving custom prices', () => {
  const staleDistressed = makeProduct('d1', { category: 'Distressed Boxy Hoodie', price: 1499 });
  const customDistressed = makeProduct('d2', { category: 'Distressed Boxy Hoodie', price: 2299 });
  const staleJogger = makeProduct('j1', { category: 'Joggers', price: 1399 });
  const customJogger = makeProduct('j2', { category: 'Joggers', price: 1699 });
  const regularHoodie = makeProduct('h1', { category: 'Hoodies', price: 1499 });

  assert.equal(migrateLegacyCategoryPrice(staleDistressed).price, 1999);
  assert.equal(migrateLegacyCategoryPrice(customDistressed).price, 2299);
  assert.equal(migrateLegacyCategoryPrice(staleJogger).price, 1499);
  assert.equal(migrateLegacyCategoryPrice(customJogger).price, 1699);
  assert.equal(migrateLegacyCategoryPrice(regularHoodie).price, 1499);

  const merged = mergeCloudProducts(
    [
      makeProduct('d1', { category: 'Distressed Boxy Hoodie', price: 1999 }),
      makeProduct('j1', { category: 'Joggers', price: 1499 }),
    ],
    [staleDistressed, staleJogger],
    new Set()
  );
  assert.equal(merged.products.find((p) => p.id === 'd1')?.price, 1999);
  assert.equal(merged.products.find((p) => p.id === 'j1')?.price, 1499);
});

test('supportsXxlSize and migrateLegacyCatalogSpecs enforce S-XL everywhere except Boxy Tees and Black Joggers and upgrade GSM/fabric specs', () => {
  const staleDistressed = makeProduct('d1', {
    category: 'Distressed Boxy Hoodie',
    price: 1499,
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    description: 'Heavyweight 360 GSM acid-washed charcoal distressed boxy hoodie.',
    color: 'Acid Washed Charcoal',
  });
  const staleGreyJogger = makeProduct('jg1', {
    category: 'Joggers',
    price: 1399,
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    description: 'Heavyweight 360 GSM heather grey fleece wide-leg sweatpants.',
    color: 'Heather Grey / Pitch Black',
  });
  const staleBlackJogger = makeProduct('jb1', {
    category: 'Joggers',
    price: 1399,
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    description: 'Pitch black 360 GSM heavyweight fleece wide-leg joggers.',
    color: 'Pitch Black / Stark White',
  });
  const boxyTee = makeProduct('t1', {
    category: 'Tees',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    color: 'Raw Bone / Off-White',
  });

  assert.equal(supportsXxlSize(boxyTee), true);
  assert.equal(supportsXxlSize(staleBlackJogger), true);
  assert.equal(supportsXxlSize(staleGreyJogger), false);
  assert.equal(supportsXxlSize(staleDistressed), false);

  const migratedDistressed = migrateLegacyCatalogSpecs(staleDistressed);
  assert.deepEqual(migratedDistressed.sizes, ['S', 'M', 'L', 'XL']);
  assert.match(migratedDistressed.description, /350 GSM/i);
  assert.match(migratedDistressed.description, /cotton terry/i);
  assert.doesNotMatch(migratedDistressed.description, /pure cotton/i);

  const migratedGreyJogger = migrateLegacyCatalogSpecs(staleGreyJogger);
  assert.deepEqual(migratedGreyJogger.sizes, ['S', 'M', 'L', 'XL']);
  assert.match(migratedGreyJogger.description, /360 GSM pure cotton/i);

  const migratedBlackJogger = migrateLegacyCatalogSpecs(staleBlackJogger);
  assert.deepEqual(migratedBlackJogger.sizes, ['S', 'M', 'L', 'XL', 'XXL']);
  assert.match(migratedBlackJogger.description, /360 GSM pure cotton/i);
});

test('live catalog enforces exact GSM, cotton specs, and S-XL / S-XXL sizing rules across all products', () => {
  for (const prod of liveCatalogProducts) {
    if (supportsXxlSize(prod)) {
      assert.deepEqual(prod.sizes, ['S', 'M', 'L', 'XL', 'XXL'], `Expected S-XXL for ${prod.id}`);
    } else {
      assert.deepEqual(prod.sizes, ['S', 'M', 'L', 'XL'], `Expected S-XL for ${prod.id}`);
    }

    if (prod.category === 'Distressed Boxy Hoodie') {
      assert.match(prod.description, /350 GSM/i, `Expected 350 GSM on ${prod.id}`);
      assert.match(prod.description, /cotton terry/i, `Expected cotton terry on ${prod.id}`);
      assert.doesNotMatch(prod.description, /pure cotton/i, `Must not claim pure cotton on ${prod.id}`);
    }

    if (prod.category === 'Joggers') {
      assert.match(prod.description, /360 GSM pure cotton/i, `Expected 360 GSM pure cotton on ${prod.id}`);
      assert.doesNotMatch(prod.description, /\bfleece\b/i, `Must not say fleece on ${prod.id}`);
    }
  }
});

