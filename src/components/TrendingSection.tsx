import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../data/products';
import { playTactileClick } from '../utils/audio';
import { ProductSkWatermark } from './ProductSkWatermark';
import { clampCarouselIndex } from '../utils/bannerFormatHelper';
import { getTrendingImageStrategy } from '../utils/imagePriorityHelper';

export function TrendingSection() {
  const { trendingProducts } = useStore();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const targetIndexRef = useRef<number>(0);
  const programmaticScrollUntilRef = useRef<number>(0);
  const [mobileIndex, setMobileIndex] = useState(0);
  const [hoveredIds, setHoveredIds] = useState<Record<string, boolean>>({});

  const markHovered = (id: string) => {
    setHoveredIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  if (trendingProducts.length === 0) return null;

  const visibleProducts = trendingProducts.slice(0, 8);
  const maxMobileSlide = Math.max(0, visibleProducts.length - 2);

  const stepMobile = (delta: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const firstCard = el.querySelector<HTMLElement>('[data-trending-card="true"]');
    const stepPx = (firstCard ? firstCard.offsetWidth : 152) + 10;
    const nextIdx = clampCarouselIndex(targetIndexRef.current, delta, maxMobileSlide);
    targetIndexRef.current = nextIdx;
    programmaticScrollUntilRef.current = Date.now() + 500;
    setMobileIndex(nextIdx);
    const maxScroll = Math.max(1, el.scrollWidth - el.clientWidth);
    el.scrollTo({ left: Math.min(maxScroll, nextIdx * stepPx), behavior: 'smooth' });
  };

  const handleMobileScroll = () => {
    const el = scrollRef.current;
    if (!el || Date.now() < programmaticScrollUntilRef.current) return;
    const firstCard = el.querySelector<HTMLElement>('[data-trending-card="true"]');
    const stepPx = (firstCard ? firstCard.offsetWidth : 152) + 10;
    const approx = Math.max(0, Math.min(maxMobileSlide, Math.round(el.scrollLeft / stepPx)));
    targetIndexRef.current = approx;
    setMobileIndex(approx);
  };

  return (
    <section
      id="trending-section"
      aria-labelledby="home-trending-heading"
      className="bg-white text-dark py-12 sm:py-16 relative z-20 overflow-hidden border-b border-black/[0.08]"
    >
      <div className="max-w-[1400px] mx-auto px-5 sm:px-10 relative z-10">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-8 border-b border-black/[0.06]">
          <div>
            <p className="font-manrope font-light text-[10px] sm:text-[11px] uppercase tracking-[0.34em] text-dark/45 mb-2">
              Rotation · {String(trendingProducts.length).padStart(2, '0')} Curated Cuts
            </p>
            <h2
              id="home-trending-heading"
              className="font-editorial font-light text-3xl sm:text-5xl tracking-[-0.015em] leading-[1.02] text-dark !mb-0"
            >
              Trending <span className="italic text-dark/80">Now</span>
            </h2>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto">
            <Link
              to="/trending"
              onClick={() => playTactileClick()}
              className="font-manrope font-normal text-[11px] uppercase tracking-[0.24em] text-dark/70 hover:text-black transition-colors inline-flex items-center gap-2.5 pb-1 border-b border-black/25 hover:border-black group"
            >
              <span>Open Trending Page</span>
              <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
            </Link>

            {maxMobileSlide > 0 && (
              <div className="flex sm:hidden items-center gap-1.5" aria-label="Trending mobile scroller">
                <button
                  type="button"
                  onClick={() => stepMobile(-1)}
                  disabled={mobileIndex === 0}
                  className="w-9 h-9 border border-black/20 bg-white text-dark active:bg-black active:text-white disabled:opacity-25 disabled:pointer-events-none flex items-center justify-center font-mono text-xs cursor-pointer"
                  aria-label="Scroll Trending previous"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() => stepMobile(1)}
                  disabled={mobileIndex >= maxMobileSlide}
                  className="w-9 h-9 border border-black/20 bg-white text-dark active:bg-black active:text-white disabled:opacity-25 disabled:pointer-events-none flex items-center justify-center font-mono text-xs cursor-pointer"
                  aria-label="Scroll Trending next"
                >
                  →
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Ordered Trending Shelf: 2 full + 3rd peeking horizontal scroll on mobile, 2/4-col grid on sm/lg */}
        <div
          ref={scrollRef}
          onScroll={handleMobileScroll}
          className="flex sm:grid sm:grid-cols-2 lg:grid-cols-4 overflow-x-auto sm:overflow-visible snap-x snap-mandatory sm:snap-none scroll-pl-4 no-scrollbar -mx-5 pl-4 pr-6 sm:mx-0 sm:px-0 gap-2.5 sm:gap-5"
        >
          {visibleProducts.map((product, idx) => {
            const imgStrategy = getTrendingImageStrategy(idx);
            const showHoverAlt = Boolean(hoveredIds[product.id]) && Boolean(product.images && product.images.length > 1);
            return (
            <Link
              key={product.id}
              to={`/product/${product.id}`}
              data-trending-card="true"
              onClick={() => playTactileClick()}
              onMouseEnter={() => markHovered(product.id)}
              onFocus={() => markHovered(product.id)}
              className="group block w-[39vw] min-w-[144px] max-w-[178px] snap-start flex-shrink-0 sm:w-auto sm:min-w-0 sm:max-w-none bg-[#fafafa] border border-black/[0.07] hover:border-black/30 transition-all duration-300 relative"
            >
              <div className="aspect-[3/4] bg-[#f4f4f1] overflow-hidden relative flex items-center justify-center p-2 sm:p-3">
                <div className="relative w-full h-full group-hover:scale-[1.04] transition-transform duration-500 ease-out">
                  <img
                    src={product.image}
                    alt={product.name}
                    loading={imgStrategy.loading}
                    decoding={imgStrategy.decoding}
                    fetchPriority={imgStrategy.fetchPriority}
                    className="w-full h-full object-contain grayscale-[8%] group-hover:grayscale-0 transition-[filter] duration-500 ease-out"
                  />

                  {showHoverAlt && product.images && (
                    <img
                      src={product.images[1]}
                      alt={`${product.name} alternate view`}
                      loading="lazy"
                      decoding="async"
                      fetchPriority="low"
                      className="absolute inset-0 w-full h-full object-contain opacity-0 group-hover:opacity-100 transition-opacity duration-500 ease-out pointer-events-none"
                    />
                  )}

                  <ProductSkWatermark />
                </div>

                <span className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 bg-black text-white font-mono font-bold text-[8px] sm:text-[9px] uppercase tracking-widest px-1.5 sm:px-2 py-0.5 z-10 shadow-sm tabular-nums">
                  #{String(idx + 1).padStart(2, '0')}
                </span>

                {product.tag && (
                  <span className="hidden sm:inline-block absolute top-2.5 right-2.5 bg-white/90 text-dark border border-black/15 font-mono text-[8px] uppercase tracking-wider px-2 py-0.5 z-10 max-w-[130px] truncate">
                    {product.tag}
                  </span>
                )}

                <div className="hidden sm:block absolute bottom-0 left-0 right-0 p-2.5 transform translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] z-20">
                  <div className="w-full bg-black text-white py-2 text-center font-mono text-[9px] uppercase tracking-[0.22em] font-bold shadow-md">
                    Inspect Unit →
                  </div>
                </div>
              </div>

              <div className="p-2.5 sm:p-4 bg-white border-t border-black/[0.05]">
                <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2">
                  <div className="min-w-0">
                    <h3 className="font-editorial font-normal text-[14px] sm:text-lg leading-snug tracking-[-0.005em] text-dark group-hover:italic truncate">
                      {product.name}
                    </h3>
                    <p className="font-manrope font-light text-[9px] sm:text-[10px] text-dark/45 uppercase tracking-[0.12em] sm:tracking-[0.14em] mt-0.5 truncate">
                      {product.category} · {product.color}
                    </p>
                  </div>
                  <p className="font-manrope font-medium text-dark text-[11px] sm:text-sm whitespace-nowrap tabular-nums">
                    {formatPrice(product.price)}
                  </p>
                </div>
              </div>
            </Link>
            );
          })}
        </div>

        {trendingProducts.length > 8 && (
          <div className="mt-8 text-center">
            <Link
              to="/trending"
              onClick={() => playTactileClick()}
              className="inline-flex items-center gap-2.5 px-6 py-3 border border-black bg-black text-white hover:bg-white hover:text-black font-mono text-[10px] sm:text-xs uppercase tracking-[0.22em] font-bold transition-colors"
            >
              View All {trendingProducts.length} Trending Silhouettes →
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
