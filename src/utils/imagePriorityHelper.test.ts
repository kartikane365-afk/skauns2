import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRIORITY_HERO_SLIDE_COUNT,
  getHeroSlideImageStrategy,
  getTrendingImageStrategy,
  getPriorityHeroPreloadUrls,
} from './imagePriorityHelper';

test('first 3 hero slides always mount eagerly with high fetchPriority on initial load', () => {
  assert.equal(PRIORITY_HERO_SLIDE_COUNT, 3);

  for (let i = 0; i < 3; i++) {
    const strategy = getHeroSlideImageStrategy({
      index: i,
      activeIndex: 0,
      prevIndex: null,
      totalSlides: 11,
      backgroundWarmupReady: false,
    });
    assert.equal(strategy.shouldMountImage, true, `slide ${i} must mount immediately`);
    assert.equal(strategy.loading, 'eager', `slide ${i} must load eagerly`);
    assert.equal(strategy.fetchPriority, 'high', `slide ${i} must have high fetchPriority`);
  }
});

test('slides 4..11 stay unmounted on initial load so they never compete with slides 1-3, logos, or trending', () => {
  for (let i = 3; i < 11; i++) {
    const strategy = getHeroSlideImageStrategy({
      index: i,
      activeIndex: 0,
      prevIndex: null,
      totalSlides: 11,
      backgroundWarmupReady: false,
    });
    assert.equal(
      strategy.shouldMountImage,
      false,
      `slide ${i} (including wrap-around slide 11) must stay unmounted at initial paint`
    );
  }
});

test('navigating to slide 2 (index 1) triggers forward lookahead for slide 4 (index 3)', () => {
  const slide3Strategy = getHeroSlideImageStrategy({
    index: 3,
    activeIndex: 1,
    prevIndex: 0,
    totalSlides: 11,
    backgroundWarmupReady: false,
  });
  assert.equal(slide3Strategy.shouldMountImage, true);
  assert.equal(slide3Strategy.loading, 'eager');
  assert.equal(slide3Strategy.fetchPriority, 'auto');

  const slide5Strategy = getHeroSlideImageStrategy({
    index: 5,
    activeIndex: 1,
    prevIndex: 0,
    totalSlides: 11,
    backgroundWarmupReady: false,
  });
  assert.equal(slide5Strategy.shouldMountImage, false);
});

test('jumping directly to slide 7 mounts it immediately with high priority and lookahead neighbors', () => {
  const activeStrategy = getHeroSlideImageStrategy({
    index: 6,
    activeIndex: 6,
    prevIndex: 0,
    totalSlides: 11,
    backgroundWarmupReady: false,
  });
  assert.equal(activeStrategy.shouldMountImage, true);
  assert.equal(activeStrategy.fetchPriority, 'high');
  assert.equal(activeStrategy.decoding, 'sync');

  const prevNeighbor = getHeroSlideImageStrategy({
    index: 5,
    activeIndex: 6,
    prevIndex: 0,
    totalSlides: 11,
    backgroundWarmupReady: false,
  });
  assert.equal(prevNeighbor.shouldMountImage, true);

  const nextNeighbor = getHeroSlideImageStrategy({
    index: 7,
    activeIndex: 6,
    prevIndex: 0,
    totalSlides: 11,
    backgroundWarmupReady: false,
  });
  assert.equal(nextNeighbor.shouldMountImage, true);
});

test('backgroundWarmupReady enables low-priority lazy mounting for slides 4..11', () => {
  const strategy = getHeroSlideImageStrategy({
    index: 8,
    activeIndex: 0,
    prevIndex: null,
    totalSlides: 11,
    backgroundWarmupReady: true,
  });
  assert.equal(strategy.shouldMountImage, true);
  assert.equal(strategy.loading, 'lazy');
  assert.equal(strategy.fetchPriority, 'low');
});

test('trending images load eagerly with high priority for first 4 cards and auto for rest', () => {
  for (let i = 0; i < 4; i++) {
    assert.deepEqual(getTrendingImageStrategy(i), {
      loading: 'eager',
      fetchPriority: 'high',
      decoding: 'async',
    });
  }
  for (let i = 4; i < 8; i++) {
    assert.deepEqual(getTrendingImageStrategy(i), {
      loading: 'eager',
      fetchPriority: 'auto',
      decoding: 'async',
    });
  }
});

test('getPriorityHeroPreloadUrls deduplicates and caps to first 3 slides', () => {
  const urls = getPriorityHeroPreloadUrls([
    { image: '/a.png' },
    { image: '/b.png' },
    { image: '/a.png' },
    { image: '/d.png' },
  ]);
  assert.deepEqual(urls, ['/a.png', '/b.png']);
});
