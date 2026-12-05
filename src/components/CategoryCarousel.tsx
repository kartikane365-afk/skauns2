import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatPrice, type Product } from '../data/products';
import type { CategoryConfig, SectionBannerConfig } from '../context/StoreContext';
import { SectionBanner } from './SectionBanner';
import { ProductSkWatermark } from './ProductSkWatermark';
import { clampCarouselIndex } from '../utils/bannerFormatHelper';

interface CategoryCarouselProps {
  index: number;
  category: CategoryConfig;
  banner?: SectionBannerConfig;
  products: Product[];
  cardsPerView: number;
}

export function CategoryCarousel({
  index,
  category,
  banner,
  products,
  cardsPerView,
}: CategoryCarouselProps) {
  const [rawSlideIndex, setSlideIndex] = useState(0);
  const [mobileScrollRatio, setMobileScrollRatio] = useState(0);
  const [mobileSlideIndex, setMobileSlideIndex] = useState(0);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [hoveredIds, setHoveredIds] = useState<Record<string, boolean>>({});
  const mobileScrollRef = useRef<HTMLDivElement | null>(null);
  const mobileTargetIndexRef = useRef<number>(0);
  const programmaticScrollUntilRef = useRef<number>(0);

  const markHovered = (id: string) => {
    setHoveredIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  const isMobileView = cardsPerView === 1;
  const effectiveVisibleCount = isMobileView ? 2 : cardsPerView;
  const maxSlide = Math.max(0, products.length - effectiveVisibleCount);
  const slideIndex = isMobileView
    ? Math.min(mobileSlideIndex, maxSlide)
    : Math.min(rawSlideIndex, maxSlide);

  const scrollMobileByCards = (deltaCards: number) => {
    const el = mobileScrollRef.current;
    if (!el) return;
    const firstCard = el.querySelector<HTMLElement>('[data-carousel-card="true"]');
    const stepPx = (firstCard ? firstCard.offsetWidth : 152) + 10;
    const nextIdx = clampCarouselIndex(mobileTargetIndexRef.current, deltaCards, maxSlide);
    mobileTargetIndexRef.current = nextIdx;
    programmaticScrollUntilRef.current = Date.now() + 500;
    setMobileSlideIndex(nextIdx);
    const maxScroll = Math.max(1, el.scrollWidth - el.clientWidth);
    const targetLeft = Math.min(maxScroll, nextIdx * stepPx);
    setMobileScrollRatio(Math.max(0, Math.min(1, targetLeft / maxScroll)));
    el.scrollTo({ left: targetLeft, behavior: 'smooth' });
  };

  const handleMobileScroll = () => {
    const el = mobileScrollRef.current;
    if (!el) return;
    const maxScroll = Math.max(1, el.scrollWidth - el.clientWidth);
    const ratio = Math.max(0, Math.min(1, el.scrollLeft / maxScroll));
    setMobileScrollRatio(ratio);
    if (Date.now() < programmaticScrollUntilRef.current) return;
    const firstCard = el.querySelector<HTMLElement>('[data-carousel-card="true"]');
    const stepPx = (firstCard ? firstCard.offsetWidth : 152) + 10;
    const approxIdx = Math.round(el.scrollLeft / stepPx);
    const clamped = Math.max(0, Math.min(maxSlide, approxIdx));
    mobileTargetIndexRef.current = clamped;
    setMobileSlideIndex(clamped);
  };

  const nextSlide = () => {
    if (isMobileView) {
      scrollMobileByCards(1);
      return;
    }
    setSlideIndex((prev) => clampCarouselIndex(Math.min(prev, maxSlide), 1, maxSlide));
  };

  const prevSlide = () => {
    if (isMobileView) {
      scrollMobileByCards(-1);
      return;
    }
    setSlideIndex((prev) => clampCarouselIndex(Math.min(prev, maxSlide), -1, maxSlide));
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isMobileView) return;
    setTouchStart(e.touches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (isMobileView || touchStart === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStart;
    if (deltaX > 45) prevSlide();
    else if (deltaX < -45) nextSlide();
    setTouchStart(null);
  };

  const sectionSlug = category.id.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const sectionId =
    category.id === 'Tees'
      ? 'boxy-tees-section'
      : category.id === 'Waffles'
        ? 'waffle-section'
        : category.id === 'Hoodies'
          ? 'hoodies-section'
          : `${sectionSlug}-section`;

  const sectionNum = String(index + 1).padStart(2, '0');
  const progressPercent = isMobileView
    ? products.length > 2
      ? Math.max(18, mobileScrollRatio * 100)
      : 100
    : maxSlide > 0
      ? (slideIndex / maxSlide) * 100
      : 100;

  return (
    <>
      {banner && (
        <SectionBanner
          title={banner.title}
          categoryName={banner.categoryName}
          gsm={banner.gsm}
          coolLine={banner.coolLine}
          image={banner.image}
          objectPosition={banner.objectPosition || 'object-[center_32%]'}
          targetSectionId={sectionId}
          itemCount={products.length}
          formatIndex={index}
          theme={banner.theme}
          ctaLink={banner.ctaLink || `/collection?category=${encodeURIComponent(category.id)}`}
          featuredProductId={banner.featuredProductId}
          featuredProductName={banner.featuredProductName}
        />
      )}

      <section
        id={sectionId}
        className="bg-white text-dark pt-12 sm:pt-20 pb-12 sm:pb-20 relative z-20 overflow-hidden border-b border-black/[0.08]"
      >
        <div className="max-w-[1400px] mx-auto px-5 sm:px-10 relative z-10">
          {/* Header with immediate Prev/Next scroller controls */}
          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between mb-6 sm:mb-12 gap-4 pb-5 border-b border-black/[0.06]">
            <div>
              <p className="font-manrope font-light text-[10px] sm:text-[11px] uppercase tracking-[0.34em] text-dark/45 mb-2">
                Chapter {sectionNum} · {category.sectionSubtitle || category.subtitle}
              </p>
              <h2 className="font-editorial font-light text-3xl sm:text-5xl tracking-[-0.015em] leading-[1.02] text-dark !mb-0">
                {category.name}
              </h2>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-6 w-full sm:w-auto">
              <Link
                to={`/collection?category=${encodeURIComponent(category.id)}`}
                className="font-manrope font-normal text-[10px] sm:text-[11px] uppercase tracking-[0.2em] sm:tracking-[0.24em] text-dark/70 hover:text-dark items-center gap-2 transition-colors duration-300 pb-1 border-b border-black/25 hover:border-black inline-flex whitespace-nowrap"
              >
                Explore All {category.id} ({products.length}) →
              </Link>

              {maxSlide > 0 && (
                <div className="flex items-center gap-1 sm:gap-1.5 shrink-0" aria-label={`${category.name} quick scroller`}>
                  <button
                    type="button"
                    onClick={prevSlide}
                    disabled={slideIndex === 0}
                    className="w-9 h-9 sm:w-10 sm:h-10 border border-black/20 bg-white text-dark hover:bg-black hover:text-white hover:border-black transition-all duration-200 disabled:opacity-25 disabled:pointer-events-none flex items-center justify-center font-mono text-xs sm:text-sm cursor-pointer"
                    aria-label={`Scroll ${category.name} previous`}
                  >
                    ←
                  </button>
                  <span className="px-1.5 sm:px-2.5 font-mono text-[10px] tracking-[0.14em] sm:tracking-[0.18em] text-dark/65 select-none tabular-nums whitespace-nowrap">
                    {String(slideIndex + 1).padStart(2, '0')} / {String(maxSlide + 1).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    onClick={nextSlide}
                    disabled={slideIndex >= maxSlide}
                    className="w-9 h-9 sm:w-10 sm:h-10 border border-black/20 bg-white text-dark hover:bg-black hover:text-white hover:border-black transition-all duration-200 disabled:opacity-25 disabled:pointer-events-none flex items-center justify-center font-mono text-xs sm:text-sm cursor-pointer"
                    aria-label={`Scroll ${category.name} next`}
                  >
                    →
                  </button>
                </div>
              )}
            </div>
          </div>

          {products.length === 0 ? (
            <div className="border border-black/10 bg-[#fafafa] py-14 text-center font-mono text-xs text-dark/50">
              No pieces published in {category.name} yet.
            </div>
          ) : (
            <>
              {/* Product Slider Track with floating edge scroller arrows on tablet/desktop */}
              <div className="relative">
                {maxSlide > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={prevSlide}
                      disabled={slideIndex === 0}
                      className="hidden sm:flex absolute left-2 top-[40%] -translate-y-1/2 z-30 w-11 h-11 items-center justify-center bg-white/95 border border-black/20 text-black hover:bg-black hover:text-white hover:border-black shadow-md transition-all duration-200 disabled:opacity-0 disabled:pointer-events-none cursor-pointer font-mono text-base"
                      aria-label={`Slide ${category.name} left`}
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      onClick={nextSlide}
                      disabled={slideIndex >= maxSlide}
                      className="hidden sm:flex absolute right-2 top-[40%] -translate-y-1/2 z-30 w-11 h-11 items-center justify-center bg-white/95 border border-black/20 text-black hover:bg-black hover:text-white hover:border-black shadow-md transition-all duration-200 disabled:opacity-0 disabled:pointer-events-none cursor-pointer font-mono text-base"
                      aria-label={`Slide ${category.name} right`}
                    >
                      →
                    </button>
                  </>
                )}

                <div
                  ref={mobileScrollRef}
                  onScroll={handleMobileScroll}
                  onTouchStart={handleTouchStart}
                  onTouchEnd={handleTouchEnd}
                  className="overflow-x-auto sm:overflow-hidden snap-x snap-mandatory sm:snap-none scroll-pl-4 no-scrollbar -mx-5 pl-4 pr-6 sm:mx-0 sm:px-0"
                >
                  <div
                    className="flex gap-2.5 sm:gap-0 w-max sm:w-auto"
                    style={
                      isMobileView
                        ? undefined
                        : {
                            transform: `translateX(-${slideIndex * (100 / cardsPerView)}%)`,
                            transition: 'transform 0.9s cubic-bezier(0.23,1,0.32,1)',
                          }
                    }
                  >
                    {products.map((product, i) => {
                      const showHoverAlt = Boolean(hoveredIds[product.id]) && Boolean(product.images && product.images.length > 1);
                      return (
                      <div
                        key={product.id}
                        id={product.id}
                        data-carousel-card="true"
                        className={`w-[39vw] min-w-[144px] max-w-[178px] snap-start sm:w-1/2 sm:min-w-0 sm:max-w-none lg:w-1/4 flex-shrink-0 sm:px-3 ${
                          i % 2 === 1 ? 'sm:pt-7' : ''
                        }`}
                      >
                        <Link
                          to={`/product/${product.id}`}
                          onMouseEnter={() => markHovered(product.id)}
                          onFocus={() => markHovered(product.id)}
                          className="group block relative"
                        >
                          <div className="hidden sm:block absolute -top-1 -left-1 z-20 font-bebas text-[5rem] leading-none text-black/[0.04] group-hover:text-black/[0.1] transition-colors duration-700 select-none pointer-events-none">
                            {String(i + 1).padStart(2, '0')}
                          </div>

                          <div className="aspect-[3/4] bg-[#f3f3f1] overflow-hidden relative border border-black/[0.06] group-hover:border-black/[0.12] transition-all duration-600 flex items-center justify-center p-2 sm:p-2.5">
                            <div className="relative w-full h-full transition-transform duration-700 ease-out group-hover:scale-105">
                              <img
                                src={product.image}
                                alt={product.name}
                                loading="lazy"
                                decoding="async"
                                fetchPriority="low"
                                className="w-full h-full object-contain grayscale-[15%] group-hover:grayscale-0 transition-[filter] duration-700 ease-out"
                              />

                              {showHoverAlt && product.images && (
                                <img
                                  src={product.images[1]}
                                  alt={`${product.name} alternate view`}
                                  loading="lazy"
                                  decoding="async"
                                  fetchPriority="low"
                                  className="absolute inset-0 w-full h-full object-contain opacity-0 group-hover:opacity-100 transition-opacity duration-700 ease-out pointer-events-none"
                                />
                              )}

                              <ProductSkWatermark />
                            </div>

                            {product.tag && (
                              <span className="absolute top-2 left-2 sm:top-3 sm:left-3 bg-black text-white font-mono text-[7px] sm:text-[9px] uppercase tracking-[0.16em] sm:tracking-[0.2em] px-1.5 sm:px-2.5 py-0.5 sm:py-1 font-bold z-10 shadow-sm max-w-[85%] truncate">
                                {product.tag}
                              </span>
                            )}

                            <div className="hidden sm:block absolute bottom-0 inset-x-0 bg-black/90 text-white py-3 text-center font-mono text-[10px] uppercase tracking-[0.3em] font-bold transform translate-y-full group-hover:translate-y-0 transition-transform duration-400 ease-[cubic-bezier(0.23,1,0.32,1)] z-20">
                              View Silhouette →
                            </div>
                          </div>

                          <div className="pt-2.5 sm:pt-3.5 pb-1 sm:pb-2 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2">
                            <div className="min-w-0">
                              <h3 className="font-editorial font-normal text-[14px] sm:text-[18px] leading-snug tracking-[-0.005em] text-dark group-hover:italic truncate">
                                {product.name}
                              </h3>
                              <p className="font-manrope font-light text-[9px] sm:text-[10px] text-dark/45 uppercase tracking-[0.12em] sm:tracking-[0.14em] mt-0.5 truncate">
                                {product.color}
                              </p>
                            </div>
                            <span className="font-manrope font-medium text-[11px] sm:text-sm text-dark flex-shrink-0 tabular-nums">
                              {formatPrice(product.price)}
                            </span>
                          </div>
                        </Link>
                      </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Slider Progress & Controls */}
              <div className="mt-6 sm:mt-12">
                <div className="relative w-full h-[1px] bg-black/10 mb-5 sm:mb-6">
                  <div
                    className="absolute top-0 left-0 h-[2px] bg-black -translate-y-[0.5px]"
                    style={{
                      width: `${progressPercent}%`,
                      transition: isMobileView ? 'width 0.15s ease-out' : 'width 0.9s cubic-bezier(0.23,1,0.32,1)',
                    }}
                  />
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="hidden sm:flex items-center gap-2 font-manrope font-light text-[11px] uppercase tracking-[0.24em] text-dark/45">
                    <span>
                      {category.name} · {products.length} Silhouettes Archived
                    </span>
                  </div>

                  <div className="flex items-center justify-center gap-3 sm:gap-4 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={prevSlide}
                      disabled={slideIndex === 0}
                      className="px-4 py-2.5 min-h-[44px] border border-black/15 font-mono text-xs uppercase tracking-widest text-dark hover:bg-black hover:text-white transition-all duration-300 disabled:opacity-25 disabled:pointer-events-none flex items-center gap-2 cursor-pointer shadow-sm"
                      aria-label={`Previous ${category.name}`}
                    >
                      <span>←</span>
                      <span className="text-[10px] font-bold">PREV</span>
                    </button>

                    <div className="px-4 py-2.5 min-h-[44px] flex items-center justify-center bg-[#f5f5f3] border border-black/10 font-mono text-[11px] tracking-widest text-dark font-bold select-none min-w-[5.5rem] text-center tabular-nums">
                      {String(slideIndex + 1).padStart(2, '0')} / {String(maxSlide + 1).padStart(2, '0')}
                    </div>

                    <button
                      type="button"
                      onClick={nextSlide}
                      disabled={slideIndex >= maxSlide}
                      className="px-4 py-2.5 min-h-[44px] border border-black/15 font-mono text-xs uppercase tracking-widest text-dark hover:bg-black hover:text-white transition-all duration-300 disabled:opacity-25 disabled:pointer-events-none flex items-center gap-2 cursor-pointer shadow-sm"
                      aria-label={`Next ${category.name}`}
                    >
                      <span className="text-[10px] font-bold">NEXT</span>
                      <span>→</span>
                    </button>
                  </div>

                  <div className="w-full sm:w-auto">
                    <Link
                      to={`/collection?category=${encodeURIComponent(category.id)}`}
                      className="font-mono text-[10px] uppercase tracking-[0.2em] text-dark/70 border border-black/15 px-6 py-3 min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center hover:bg-black hover:text-white transition-all duration-300 font-bold"
                    >
                      View All {category.id} ({products.length}) →
                    </Link>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}
