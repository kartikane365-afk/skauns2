import { Link } from 'react-router-dom';
import type { HeroSlideConfig } from '../context/StoreContext';
import {
  cleanEditorialMeta,
  toEditorialTitle,
} from '../utils/bannerFormatHelper';
import {
  PRIORITY_HERO_SLIDE_COUNT,
  getHeroSlideImageStrategy,
} from '../utils/imagePriorityHelper';

interface HeroBannerSlideProps {
  slide: HeroSlideConfig;
  index: number;
  totalSlides: number;
  activeIndex: number;
  prevIndex: number | null;
  backgroundWarmupReady: boolean;
  onPriorityImageLoad?: (index: number) => void;
  isActive: boolean;
  isPrev: boolean;
}

export function HeroBannerSlide({
  slide,
  index,
  totalSlides,
  activeIndex,
  prevIndex,
  backgroundWarmupReady,
  onPriorityImageLoad,
  isActive,
  isPrev,
}: HeroBannerSlideProps) {
  const isDark = slide.theme === 'dark';
  const line1 = toEditorialTitle(slide.headlineLine1);
  const line2 = toEditorialTitle(slide.headlineLine2);
  const cleanCategory = cleanEditorialMeta(slide.category);
  const cleanTagline = toEditorialTitle(slide.tagline);
  const cleanBadgeTitle = cleanEditorialMeta(slide.badgeTitle);
  const slideNum = String(index + 1).padStart(2, '0');
  const totalNum = String(totalSlides).padStart(2, '0');

  const imageStrategy = getHeroSlideImageStrategy({
    index,
    activeIndex,
    prevIndex,
    totalSlides,
    backgroundWarmupReady,
  });

  const handleImageSettled = () => {
    if (index < PRIORITY_HERO_SLIDE_COUNT && onPriorityImageLoad) {
      onPriorityImageLoad(index);
    }
  };

  return (
    <div
      data-hero-slide-index={index}
      className="absolute inset-0 w-full h-full"
      style={{
        zIndex: isActive ? 10 : isPrev ? 8 : 0,
        opacity: isActive ? 1 : 0,
        transition: 'opacity 0.85s cubic-bezier(0.23,1,0.32,1)',
        pointerEvents: isActive ? 'auto' : 'none',
      }}
    >
      {/* Full-bleed campaign photography — clicking anywhere on the banner navigates directly to the featured product/category */}
      <Link
        to={slide.ctaLink}
        aria-label={`${line1} ${line2} — ${slide.ctaText}`}
        className="block absolute inset-0 w-full h-full group cursor-pointer"
      >
        {imageStrategy.shouldMountImage ? (
          <img
            src={slide.image}
            alt={slide.alt}
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover ${slide.objectPosition} block transition-transform duration-1000 ease-out group-hover:scale-[1.015]`}
            loading={imageStrategy.loading}
            decoding={imageStrategy.decoding}
            fetchPriority={imageStrategy.fetchPriority}
            onLoad={handleImageSettled}
            onError={handleImageSettled}
          />
        ) : (
          <div className="w-full h-full bg-[#0a0a0a]" aria-hidden="true" />
        )}

        {/* Adaptive top contrast scrim so the floating transparent Navbar stays razor-legible */}
        {isDark ? (
          <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/60 via-black/22 to-transparent pointer-events-none" />
        ) : (
          <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-white/55 via-white/20 to-transparent pointer-events-none" />
        )}

        {/* Bottom-left atmospheric scrim keeping subject and bottom-right SK monogram crisp */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/24 to-transparent pointer-events-none" />
      </Link>

      {/* Quiet top-right editorial frame index (positioned cleanly below floating navbar) */}
      <div
        className="absolute top-20 md:top-24 right-5 sm:right-12 lg:right-16 z-20 pointer-events-none select-none text-right"
        style={{
          opacity: isActive ? 1 : 0,
          transition: 'opacity 0.8s 0.25s cubic-bezier(0.23,1,0.32,1)',
        }}
      >
        <span
          className={`font-manrope font-light text-[11px] tracking-[0.32em] tabular-nums block ${
            isDark
              ? 'text-white/85 [text-shadow:_0_1px_12px_rgba(0,0,0,0.65)]'
              : 'text-black/75 [text-shadow:_0_1px_10px_rgba(255,255,255,0.75)]'
          }`}
        >
          {slideNum} / {totalNum}
        </span>
      </div>

      {/* Unified Format 01: Editorial Luxury Serif (IM Fell English + Manrope) — bottom-right kept open for SK monogram */}
      <div
        className="absolute bottom-16 sm:bottom-20 left-5 sm:left-12 lg:left-20 right-24 sm:right-36 z-20 pointer-events-none"
        style={{
          opacity: isActive ? 1 : 0,
          transform: isActive ? 'translateY(0)' : 'translateY(18px)',
          transition:
            'opacity 0.85s 0.2s cubic-bezier(0.23,1,0.32,1), transform 0.85s 0.2s cubic-bezier(0.23,1,0.32,1)',
        }}
      >
        <div className="max-w-lg">
          <p className="font-manrope font-light text-[10px] sm:text-[11px] uppercase tracking-[0.34em] text-white/80 mb-2.5 sm:mb-3">
            {cleanCategory}
          </p>

          <h1 className="font-editorial font-normal text-[2.75rem] sm:text-[4rem] lg:text-[4.85rem] leading-[0.98] tracking-[-0.01em] text-white select-none text-balance">
            <span>{line1}</span>{' '}
            <span className="italic text-white/92">{line2}</span>
          </h1>

          <p className="font-manrope font-light text-xs sm:text-[13px] tracking-[0.04em] text-white/80 mt-3 sm:mt-3.5 max-w-md leading-relaxed">
            {cleanTagline} · {cleanBadgeTitle}
          </p>

          <div className="mt-5 sm:mt-6 pointer-events-auto">
            <Link
              to={slide.ctaLink}
              className="group inline-flex items-center gap-3 pb-1.5 border-b border-white/55 hover:border-white font-manrope font-normal text-[11px] sm:text-xs uppercase tracking-[0.26em] text-white transition-colors duration-300 min-h-[40px]"
            >
              <span>{slide.ctaText}</span>
              <span className="inline-block transition-transform duration-300 group-hover:translate-x-1">
                →
              </span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
