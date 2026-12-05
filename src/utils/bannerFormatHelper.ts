export type BannerTypographyFormat = 'editorial-serif';

export type NavbarVisualMode = 'transparent-light-text' | 'transparent-dark-text' | 'solid-white';

export const WHITE_SKAUNS_LOGO = '/assets/aistudio/Spiky_White_SKAUNS_Logo_b68093b4.png';
export const BLACK_SKAUNS_LOGO = '/logo.png';

/**
 * Unifies all banners across the site to the selected Format 01 (Editorial Luxury Serif).
 */
export function getBannerFormatForIndex(_index: number): BannerTypographyFormat {
  return 'editorial-serif';
}

/**
 * Determines the navbar visual mode based on route, scroll state, drawer state, and active hero slide theme.
 * - On the landing page at the top (unscrolled, drawer closed): transparent over the hero image,
 *   using white logo + white elements on dark slides and black logo + black elements on light slides.
 * - On scroll or on any non-home page: solid white background with black logo and black elements.
 */
export function resolveNavbarVisualMode(params: {
  pathname: string;
  scrolled: boolean;
  menuOpen: boolean;
  heroTheme: 'dark' | 'light';
}): NavbarVisualMode {
  const { pathname, scrolled, menuOpen, heroTheme } = params;
  if (pathname !== '/' || scrolled || menuOpen) {
    return 'solid-white';
  }
  return heroTheme === 'dark' ? 'transparent-light-text' : 'transparent-dark-text';
}

/**
 * Converts shouting uppercase strings like "BOXY" or "FITS." into refined editorial Title Case ("Boxy", "Fits"),
 * removing harsh trailing full stops used in brutalist headlines.
 */
export function toEditorialTitle(raw: string): string {
  const cleaned = raw.trim().replace(/\.+$/, '');
  if (!cleaned) return '';
  return cleaned
    .split(/\s+/)
    .map((word) => {
      if (/^[A-Z0-9-]{2,}$/.test(word) && /\d/.test(word)) return word;
      if (word.toUpperCase() === 'GSM' || word.toUpperCase() === 'SK') return word.toUpperCase();
      return word
        .split('-')
        .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : ''))
        .join('-');
    })
    .join(' ');
}

export const ALL_CAMPAIGN_BANNER_PATHS = [
  '/banners/campaign/campaign-jogger-cathedral.png',
  '/banners/campaign/campaign-waffle-ribcage.png',
  '/banners/campaign/campaign-waffle-arachnid.png',
  '/banners/campaign/campaign-waffle-indigo.png',
  '/banners/campaign/campaign-jogger-tribal.png',
  '/banners/campaign/campaign-waffle-noir.png',
  '/banners/campaign/campaign-waffle-wraith.png',
  '/banners/campaign/campaign-waffle-acidstreak.png',
  '/banners/campaign/campaign-jogger-dragon.png',
  '/banners/campaign/campaign-waffle-duo.png',
  '/banners/campaign/campaign-distressed-faith.png',
] as const;

export function clampCarouselIndex(current: number, delta: number, maxIndex: number): number {
  const safeMax = Math.max(0, maxIndex);
  return Math.max(0, Math.min(safeMax, current + delta));
}

export interface MobilePeekGeometry {
  cardWidthPx: number;
  fullyVisibleCount: number;
  thirdCardVisiblePx: number;
  thirdCardPeekRatio: number;
}

/**
 * Computes mobile horizontal carousel peek geometry for a given viewport width
 * using the 39vw card width (clamped 144..178px), 16px left inset, and 10px gap.
 * Guarantees 2 full cards + a clear partial peek of the 3rd card on mobile phones.
 */
export function computeMobilePeekGeometry(
  viewportWidth: number,
  leftInset = 16,
  gap = 10
): MobilePeekGeometry {
  const rawWidth = viewportWidth * 0.39;
  const cardWidthPx = Math.max(144, Math.min(178, rawWidth));

  let fullyVisibleCount = 0;
  for (let i = 0; i < 6; i++) {
    const rightEdge = leftInset + i * (cardWidthPx + gap) + cardWidthPx;
    if (rightEdge <= viewportWidth) {
      fullyVisibleCount++;
    }
  }

  const thirdLeft = leftInset + 2 * (cardWidthPx + gap);
  const thirdCardVisiblePx = Math.max(0, Math.min(cardWidthPx, viewportWidth - thirdLeft));
  const thirdCardPeekRatio = cardWidthPx > 0 ? thirdCardVisiblePx / cardWidthPx : 0;

  return {
    cardWidthPx,
    fullyVisibleCount,
    thirdCardVisiblePx,
    thirdCardPeekRatio,
  };
}

/**
 * Splits a section banner title + category into an upright lead word and an italic accent word
 * without awkward duplicates (e.g. "BOXY" + "Heavyweight Tees" -> { lead: "Boxy", accent: "Tees" }).
 */
export function splitBannerEditorialHeading(
  title: string,
  categoryName: string
): { lead: string; accent: string } {
  const lead = toEditorialTitle(title);
  const catWords = toEditorialTitle(categoryName).split(/\s+/).filter(Boolean);
  const lastWord = catWords[catWords.length - 1] || '';

  if (lead.toLowerCase() === 'distressed') {
    return { lead: 'Distressed', accent: 'Boxy' };
  }
  if (lead.toLowerCase() === 'joggers' || lead.toLowerCase() === 'wide-leg') {
    return { lead: 'Wide-Leg', accent: 'Joggers' };
  }

  if (lastWord && lastWord.toLowerCase() !== lead.toLowerCase()) {
    // Avoid "Hoodie Heavyweight" — prefer "Heavyweight Hoodies" feel when category ends with Heavyweight
    if (lastWord.toLowerCase() === 'heavyweight') {
      return { lead: 'Heavyweight', accent: `${lead}s` };
    }
    return { lead, accent: lastWord };
  }
  return { lead, accent: 'Series' };
}

/**
 * Replaces mechanical double slashes ("//") and single slashes with refined typographic middots ("·").
 */
export function cleanEditorialMeta(raw: string): string {
  return raw
    .trim()
    .replace(/\s*\/\/\s*/g, ' · ')
    .replace(/\s+\/\s+/g, ' · ')
    .replace(/\.+$/, '');
}
