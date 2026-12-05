import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanEditorialMeta,
  getBannerFormatForIndex,
  resolveNavbarVisualMode,
  splitBannerEditorialHeading,
  toEditorialTitle,
} from './bannerFormatHelper';

test('getBannerFormatForIndex unifies all banners to editorial-serif format', () => {
  assert.equal(getBannerFormatForIndex(0), 'editorial-serif');
  assert.equal(getBannerFormatForIndex(1), 'editorial-serif');
  assert.equal(getBannerFormatForIndex(2), 'editorial-serif');
});

test('resolveNavbarVisualMode adapts to dark/light hero slides and switches to solid white on scroll or subpages', () => {
  assert.equal(
    resolveNavbarVisualMode({ pathname: '/', scrolled: false, menuOpen: false, heroTheme: 'dark' }),
    'transparent-light-text'
  );
  assert.equal(
    resolveNavbarVisualMode({ pathname: '/', scrolled: false, menuOpen: false, heroTheme: 'light' }),
    'transparent-dark-text'
  );
  assert.equal(
    resolveNavbarVisualMode({ pathname: '/', scrolled: true, menuOpen: false, heroTheme: 'dark' }),
    'solid-white'
  );
  assert.equal(
    resolveNavbarVisualMode({ pathname: '/collection', scrolled: false, menuOpen: false, heroTheme: 'dark' }),
    'solid-white'
  );
  assert.equal(
    resolveNavbarVisualMode({ pathname: '/', scrolled: false, menuOpen: true, heroTheme: 'dark' }),
    'solid-white'
  );
});

test('toEditorialTitle softens uppercase brutalist headlines into clean editorial Title Case', () => {
  assert.equal(toEditorialTitle('BOXY'), 'Boxy');
  assert.equal(toEditorialTitle('FITS.'), 'Fits');
  assert.equal(toEditorialTitle('CYBER ARMOR.'), 'Cyber Armor');
  assert.equal(toEditorialTitle('AVANT-GARDE'), 'Avant-Garde');
  assert.equal(toEditorialTitle('SS26 DROP'), 'SS26 Drop');
});

import {
  ALL_CAMPAIGN_BANNER_PATHS,
  clampCarouselIndex,
  computeMobilePeekGeometry,
} from './bannerFormatHelper';

test('splitBannerEditorialHeading produces clean upright + italic pairs across all 5 categories', () => {
  assert.deepEqual(splitBannerEditorialHeading('BOXY', 'Heavyweight Tees'), {
    lead: 'Boxy',
    accent: 'Tees',
  });
  assert.deepEqual(splitBannerEditorialHeading('WAFFLE', 'Cotton Blend Knit'), {
    lead: 'Waffle',
    accent: 'Knit',
  });
  assert.deepEqual(splitBannerEditorialHeading('HOODIE', 'Pure Cotton Heavyweight'), {
    lead: 'Heavyweight',
    accent: 'Hoodies',
  });
  assert.deepEqual(splitBannerEditorialHeading('DISTRESSED', 'Distressed Boxy Cut'), {
    lead: 'Distressed',
    accent: 'Boxy',
  });
  assert.deepEqual(splitBannerEditorialHeading('JOGGERS', 'Wide-Leg Heavyweight Fleece'), {
    lead: 'Wide-Leg',
    accent: 'Joggers',
  });
});

test('all 11 campaign photos are SK-branded and place former 1st and 3rd slides at the end', () => {
  assert.equal(ALL_CAMPAIGN_BANNER_PATHS.length, 11);
  assert.equal(new Set(ALL_CAMPAIGN_BANNER_PATHS).size, 11);
  for (const imgPath of ALL_CAMPAIGN_BANNER_PATHS) {
    assert.ok(imgPath.startsWith('/banners/campaign/'), `Unexpected path: ${imgPath}`);
  }
  assert.equal(ALL_CAMPAIGN_BANNER_PATHS[0], '/banners/campaign/campaign-jogger-cathedral.png');
  assert.equal(ALL_CAMPAIGN_BANNER_PATHS[9], '/banners/campaign/campaign-waffle-duo.png');
  assert.equal(ALL_CAMPAIGN_BANNER_PATHS[10], '/banners/campaign/campaign-distressed-faith.png');
});

test('clampCarouselIndex supports rapid next/prev stepping without out-of-bounds overflow', () => {
  assert.equal(clampCarouselIndex(0, -1, 8), 0);
  assert.equal(clampCarouselIndex(0, 1, 8), 1);
  assert.equal(clampCarouselIndex(1, 1, 8), 2);
  assert.equal(clampCarouselIndex(8, 1, 8), 8);
  assert.equal(clampCarouselIndex(3, 1, 0), 0);
});

test('computeMobilePeekGeometry ensures 2 full products and a clear 3rd product peek across mobile widths', () => {
  for (const width of [360, 375, 390, 414, 430]) {
    const metrics = computeMobilePeekGeometry(width);
    assert.equal(metrics.fullyVisibleCount, 2, `Expected 2 full cards at ${width}px`);
    assert.ok(
      metrics.thirdCardPeekRatio >= 0.2 && metrics.thirdCardPeekRatio <= 0.45,
      `Expected 3rd card peek ratio 20%–45% at ${width}px, got ${(metrics.thirdCardPeekRatio * 100).toFixed(1)}%`
    );
  }
});

test('cleanEditorialMeta replaces mechanical slashes with clean middot separators', () => {
  assert.equal(cleanEditorialMeta('SS26 Capsule // 01'), 'SS26 Capsule · 01');
  assert.equal(cleanEditorialMeta('Series / 01'), 'Series · 01');
  assert.equal(cleanEditorialMeta('THE NEW STANDARD.'), 'THE NEW STANDARD');
});
