export const PRIORITY_HERO_SLIDE_COUNT = 3;

export type ImageFetchPriority = 'high' | 'low' | 'auto';
export type ImageLoadingMode = 'eager' | 'lazy';
export type ImageDecodingMode = 'sync' | 'async' | 'auto';

export interface HeroSlideImageStrategy {
  shouldMountImage: boolean;
  loading: ImageLoadingMode;
  fetchPriority: ImageFetchPriority;
  decoding: ImageDecodingMode;
}

export interface HeroSlideStrategyInput {
  index: number;
  activeIndex: number;
  prevIndex: number | null;
  totalSlides: number;
  backgroundWarmupReady: boolean;
}

/**
 * Computes zero-quality-loss network loading priority for each hero banner slide.
 * - Slides 0, 1, 2 (first 3 slides) ALWAYS mount immediately with eager + high priority.
 * - Active, previous, and +/- lookahead slides (next 2, prev 1) mount immediately when navigated to.
 * - Remaining slides (index >= 3) do NOT fire network requests until backgroundWarmupReady is true
 *   (after first 3 slides + logos + trending finish initial load), keeping critical bandwidth clear.
 */
export function getHeroSlideImageStrategy({
  index,
  activeIndex,
  prevIndex,
  totalSlides,
  backgroundWarmupReady,
}: HeroSlideStrategyInput): HeroSlideImageStrategy {
  const safeTotal = Math.max(1, totalSlides);
  const isInitialPrioritySlide = index >= 0 && index < PRIORITY_HERO_SLIDE_COUNT;
  const isActive = index === activeIndex;
  const isPrev = prevIndex !== null && index === prevIndex;

  const next1 = (activeIndex + 1) % safeTotal;
  const next2 = (activeIndex + 2) % safeTotal;
  const prevWrap = (activeIndex - 1 + safeTotal) % safeTotal;

  // Keep wrap-around prev slide deferred on initial paint when standing on slide 0
  // so slide #11 doesn't steal bandwidth from slides #1, #2, #3 + logos + trending!
  const isPrevWrapImmediate = activeIndex > 0 && index === prevWrap;
  const isForwardLookahead = index === next1 || index === next2;

  if (isInitialPrioritySlide) {
    return {
      shouldMountImage: true,
      loading: 'eager',
      fetchPriority: 'high',
      decoding: isActive || index === 0 ? 'sync' : 'async',
    };
  }

  if (isActive || isPrev) {
    return {
      shouldMountImage: true,
      loading: 'eager',
      fetchPriority: isActive ? 'high' : 'auto',
      decoding: isActive ? 'sync' : 'async',
    };
  }

  if (isForwardLookahead || isPrevWrapImmediate) {
    return {
      shouldMountImage: true,
      loading: 'eager',
      fetchPriority: 'auto',
      decoding: 'async',
    };
  }

  if (backgroundWarmupReady) {
    return {
      shouldMountImage: true,
      loading: 'lazy',
      fetchPriority: 'low',
      decoding: 'async',
    };
  }

  return {
    shouldMountImage: false,
    loading: 'lazy',
    fetchPriority: 'low',
    decoding: 'async',
  };
}

export interface ProductCardImageStrategy {
  loading: ImageLoadingMode;
  fetchPriority: ImageFetchPriority;
  decoding: ImageDecodingMode;
}

/**
 * Priority strategy for Trending Now cards on the landing page.
 * All visible Trending primary images load eagerly (ahead of below-the-fold categories),
 * with the first 4 visible cards elevated to high priority.
 */
export function getTrendingImageStrategy(index: number): ProductCardImageStrategy {
  return {
    loading: 'eager',
    fetchPriority: index < 4 ? 'high' : 'auto',
    decoding: 'async',
  };
}

/**
 * Extracts unique non-empty URLs for the first N priority hero slides to preload.
 */
export function getPriorityHeroPreloadUrls(
  slides: ReadonlyArray<{ image?: string }>,
  count: number = PRIORITY_HERO_SLIDE_COUNT
): string[] {
  const seen = new Set<string>();
  const urls: string[] = [];
  for (let i = 0; i < Math.min(count, slides.length); i++) {
    const raw = slides[i]?.image?.trim();
    if (raw && !seen.has(raw)) {
      seen.add(raw);
      urls.push(raw);
    }
  }
  return urls;
}
