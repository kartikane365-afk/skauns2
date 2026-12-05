import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HOME_CATEGORY_CIRCLES,
  CANONICAL_CATEGORY_ORDER,
  sortCategoriesByCanonicalOrder,
  countProductsForHomeCategory,
  resolveCategoryParam,
} from './categoryHelper';
import { products as defaultProducts, type Product } from '../data/products';

const sampleCategories = [
  { id: 'Tees', name: 'Heavyweight Tees' },
  { id: 'Waffles', name: 'Waffle Knit' },
  { id: 'Hoodies', name: 'Heavyweight Hoodies' },
  { id: 'Distressed Boxy Hoodie', name: 'Distressed Boxy Hoodie' },
];

test('HOME_CATEGORY_CIRCLES preserves exact requested order: Waffle, Distressed, Hoodie, Jogger, Boxy Tee', () => {
  assert.deepEqual(
    HOME_CATEGORY_CIRCLES.map((c) => c.id),
    ['Waffles', 'Distressed Boxy Hoodie', 'Hoodies', 'Joggers', 'Tees']
  );
  assert.deepEqual(
    HOME_CATEGORY_CIRCLES.map((c) => c.label),
    ['Waffle', 'Distressed Boxy Hoodie', 'Hoodie', 'Jogger', 'Boxy Tee']
  );
  assert.equal(HOME_CATEGORY_CIRCLES[1]?.image, '/assets/aistudio/image_3a4e32e0.png');
});

test('sortCategoriesByCanonicalOrder places Waffle, Distressed, Hoodie, Jogger, Boxy first and keeps custom categories after', () => {
  const input = [
    { id: 'Tees', orderIndex: 0 },
    { id: 'CustomCap', orderIndex: 99 },
    { id: 'Joggers', orderIndex: 4 },
    { id: 'Waffles', orderIndex: 1 },
    { id: 'Hoodies', orderIndex: 2 },
    { id: 'Distressed Boxy Hoodie', orderIndex: 3 },
  ];
  const sorted = sortCategoriesByCanonicalOrder(input);
  assert.deepEqual(
    sorted.map((c) => c.id),
    [...CANONICAL_CATEGORY_ORDER, 'CustomCap']
  );
  assert.deepEqual(
    sorted.map((c) => c.orderIndex),
    [0, 1, 2, 3, 4, 5]
  );
});

test('resolveCategoryParam handles plural, singular, and alias slugs including Joggers and Distressed Boxy Hoodie', () => {
  assert.equal(resolveCategoryParam(null, sampleCategories), 'All');
  assert.equal(resolveCategoryParam('waffle', sampleCategories), 'Waffles');
  assert.equal(resolveCategoryParam('Waffles', sampleCategories), 'Waffles');
  assert.equal(resolveCategoryParam('tshirt', sampleCategories), 'Tees');
  assert.equal(resolveCategoryParam('t-shirt', sampleCategories), 'Tees');
  assert.equal(resolveCategoryParam('hoodie', sampleCategories), 'Hoodies');
  assert.equal(resolveCategoryParam('jogger', sampleCategories), 'Joggers');
  assert.equal(resolveCategoryParam('Joggers', sampleCategories), 'Joggers');
  assert.equal(resolveCategoryParam('Distressed Boxy Hoodie', sampleCategories), 'Distressed Boxy Hoodie');
  assert.equal(resolveCategoryParam('distressed-boxy-hoodie', sampleCategories), 'Distressed Boxy Hoodie');
  assert.equal(resolveCategoryParam('distressed', sampleCategories), 'Distressed Boxy Hoodie');
  assert.equal(resolveCategoryParam('Specials', sampleCategories), 'Distressed Boxy Hoodie');
  assert.equal(resolveCategoryParam('unknown', sampleCategories), 'All');
});

test('countProductsForHomeCategory counts matching silhouettes dynamically', () => {
  const mockProducts = [
    { id: '1', category: 'Waffles' },
    { id: '2', category: 'Tees' },
    { id: '3', category: 'Hoodies' },
    { id: '4', category: 'Hoodies' },
    { id: '5', category: 'Distressed Boxy Hoodie' },
  ] as Product[];

  const counts = HOME_CATEGORY_CIRCLES.map((item) => countProductsForHomeCategory(item, mockProducts));
  assert.deepEqual(counts, [1, 1, 2, 0, 1]);
});

test('live catalog includes moved waffle, new hoodie, joggers, and all 4 distressed boxy hoodies', () => {
  const waffleCircle = HOME_CATEGORY_CIRCLES.find((c) => c.id === 'Waffles');
  const hoodieCircle = HOME_CATEGORY_CIRCLES.find((c) => c.id === 'Hoodies');
  const joggerCircle = HOME_CATEGORY_CIRCLES.find((c) => c.id === 'Joggers');
  const distressedCircle = HOME_CATEGORY_CIRCLES.find((c) => c.id === 'Distressed Boxy Hoodie');
  assert.ok(waffleCircle);
  assert.ok(hoodieCircle);
  assert.ok(joggerCircle);
  assert.ok(distressedCircle);

  assert.equal(countProductsForHomeCategory(waffleCircle, defaultProducts), 23);
  assert.equal(countProductsForHomeCategory(hoodieCircle, defaultProducts), 17);
  assert.equal(countProductsForHomeCategory(joggerCircle, defaultProducts), 9);
  assert.equal(countProductsForHomeCategory(distressedCircle, defaultProducts), 4);

  const movedWaffle = defaultProducts.find((p) => p.id === 'waffle-winged-skull-cross');
  assert.ok(movedWaffle);
  assert.equal(movedWaffle.category, 'Waffles');
  assert.equal(
    movedWaffle.image,
    '/assets/aistudio/Gemini_Generated_Image_-_2026-12-04T235310.889_6faf0735.png'
  );

  const expectedNewWaffles = [
    ['waffle-sk-acid-streak-charcoal', '/assets/aistudio/Gemini_Generated_Image__85__af8c630a.png'],
    ['waffle-sk-indigo-ombre', '/assets/aistudio/Gemini_Generated_Image__79__6c1afa85.png'],
    ['waffle-cyber-ribcage-spine', '/assets/aistudio/Gemini_Generated_Image__73__8befe249.png'],
    ['waffle-cathedral-window-factoria', '/assets/aistudio/Gemini_Generated_Image__68__ca84225d.png'],
    ['waffle-sk-noir-essential', '/assets/aistudio/Gemini_Generated_Image__43__efa1e9ed.png'],
    ['waffle-winged-wraith-web', '/assets/aistudio/Gemini_Generated_Image__50__7269a58a.png'],
    ['waffle-arachnid-fang-black', '/assets/aistudio/Gemini_Generated_Image__91__467f8ec7.png'],
  ] as const;

  for (const [id, expectedImage] of expectedNewWaffles) {
    const prod = defaultProducts.find((p) => p.id === id);
    assert.ok(prod, `Expected waffle ${id} to exist`);
    assert.equal(prod.category, 'Waffles');
    assert.equal(prod.images.length, 6);
    assert.equal(prod.image, expectedImage);
    assert.equal(prod.images[0], expectedImage);
  }

  const cobaltHoodie = defaultProducts.find((p) => p.id === 'hoodie-cobalt-cyber-seraph');
  assert.ok(cobaltHoodie);
  assert.equal(cobaltHoodie.category, 'Hoodies');
  assert.equal(cobaltHoodie.images.length, 6);
  assert.equal(cobaltHoodie.image, '/assets/aistudio/Gemini_Generated_Image__32__31599959.png');
  assert.equal(cobaltHoodie.images[0], cobaltHoodie.image);

  const joggers = defaultProducts.filter((p) => p.category === 'Joggers');
  assert.deepEqual(
    joggers.map((p) => [p.id, p.image, p.images.length]),
    [
      ['jogger-sk-crest-heather-grey', '/assets/aistudio/Gemini_Generated_Image__28__a4dd0549.png', 4],
      ['jogger-cyber-dragon-heather-grey', '/assets/aistudio/Gemini_Generated_Image__14__bd47833c.png', 3],
      ['jogger-chrome-star-crashout-black', '/assets/aistudio/Gemini_Generated_Image__24__14e22202.png', 3],
      ['jogger-cathedral-spire-twin', '/assets/aistudio/Gemini_Generated_Image__17__2308583a.png', 4],
      ['jogger-briar-cross-heather-grey', '/assets/aistudio/Gemini_Generated_Image__21__9aa5fc1a.png', 3],
      ['jogger-tribal-fang-black', '/assets/aistudio/Gemini_Generated_Image__11__41fbe20f.png', 3],
      ['jogger-kanji-bone-thorn', '/assets/aistudio/Gemini_Generated_Image__7__0994c52e.png', 4],
      ['jogger-blackness-filigree-cross', '/assets/aistudio/Gemini_Generated_Image__3__a9b671cd.png', 4],
      ['jogger-history-seraph-dome', '/assets/aistudio/Gemini_Generated_Image_9528c683.png', 3],
    ]
  );

  joggers.forEach((p) => {
    assert.equal(p.price, 1499, `Expected jogger ${p.id} price to be 1499`);
  });

  const distressedHoodies = defaultProducts.filter((p) => p.category === 'Distressed Boxy Hoodie');
  assert.deepEqual(
    distressedHoodies.map((p) => p.image),
    [
      '/assets/aistudio/Gemini_Generated_Image__98__74fabf18.png',
      '/assets/aistudio/Gemini_Generated_Image__62__c5045347.png',
      '/assets/aistudio/Gemini_Generated_Image__56__01ea6c38.png',
      '/assets/aistudio/Gemini_Generated_Image__38__1f12c218.png',
    ]
  );
  distressedHoodies.forEach((p) => {
    assert.equal(p.images[0], p.image);
    assert.equal(p.images.length, 6);
    assert.equal(p.price, 1999, `Expected distressed hoodie ${p.id} price to be 1999`);
  });
});
