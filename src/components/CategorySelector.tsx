import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { playTactileClick } from '../utils/audio';
import {
  HOME_CATEGORY_CIRCLES,
  countProductsForHomeCategory,
} from '../utils/categoryHelper';

export function CategorySelector() {
  const { products } = useStore();

  return (
    <section
      aria-labelledby="home-category-heading"
      className="bg-white text-dark relative z-20 border-b border-black/[0.08]"
    >
      <div className="max-w-[1400px] mx-auto px-5 sm:px-10 py-10 sm:py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-6 sm:pb-8 mb-7 sm:mb-10 border-b border-black/[0.06]">
          <div>
            <p className="font-manrope font-light text-[10px] sm:text-[11px] uppercase tracking-[0.34em] text-dark/45 mb-2">
              Silhouettes · SS26
            </p>
            <h2
              id="home-category-heading"
              className="font-editorial font-light text-3xl sm:text-5xl tracking-[-0.015em] leading-[1.02] text-dark !mb-0"
            >
              Shop by <span className="italic text-dark/80">Category</span>
            </h2>
          </div>

          <Link
            to="/collection"
            onClick={() => playTactileClick()}
            className="font-manrope font-normal text-[11px] uppercase tracking-[0.24em] text-dark/70 hover:text-black transition-colors inline-flex items-center gap-2.5 self-start sm:self-auto pb-1 border-b border-black/25 hover:border-black group"
          >
            <span>Explore Full Archive</span>
            <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-y-8 gap-x-5 sm:gap-7 lg:gap-8 max-w-6xl mx-auto">
          {HOME_CATEGORY_CIRCLES.map((cat) => {
            const count = countProductsForHomeCategory(cat, products);
            const isComingSoon = count === 0;

            return (
              <Link
                key={cat.id}
                to={cat.to}
                onClick={() => playTactileClick()}
                aria-label={
                  isComingSoon
                    ? `${cat.label} — Coming soon`
                    : `${cat.label} — ${count} ${count === 1 ? 'piece' : 'pieces'}`
                }
                className="group flex flex-col items-center text-center focus:outline-none min-w-0 last:col-span-2 sm:last:col-span-1"
              >
                <div className="relative w-28 h-28 sm:w-34 sm:h-34 lg:w-36 lg:h-36 xl:w-40 xl:h-40 rounded-full bg-[#f6f6f3] border border-black/15 p-3.5 sm:p-4.5 flex items-center justify-center transition-all duration-300 ease-out group-hover:bg-white group-hover:border-black group-hover:-translate-y-1 group-hover:shadow-[0_14px_28px_-12px_rgba(0,0,0,0.18)] group-focus-visible:ring-2 group-focus-visible:ring-black group-focus-visible:ring-offset-4">
                  <img
                    src={cat.image}
                    alt={cat.alt}
                    loading="lazy"
                    decoding="async"
                    fetchPriority="low"
                    className={`w-full h-full object-contain mix-blend-multiply transition-transform duration-300 ease-out group-hover:scale-[1.06] ${
                      isComingSoon ? 'opacity-80 group-hover:opacity-100' : ''
                    }`}
                  />
                  {isComingSoon && (
                    <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-black text-white font-manrope text-[8px] uppercase tracking-[0.22em] px-2.5 py-0.5 rounded-full whitespace-nowrap shadow-sm">
                      Soon
                    </span>
                  )}
                </div>

                <span className="mt-4 sm:mt-5 font-editorial font-normal text-lg sm:text-xl tracking-[-0.005em] leading-snug text-dark group-hover:italic transition-all max-w-[180px]">
                  {cat.label}
                </span>

                <span className="mt-1 font-manrope font-light text-[10px] uppercase tracking-[0.18em] text-dark/45">
                  {isComingSoon
                    ? cat.spec
                    : `${cat.spec} · ${count} ${count === 1 ? 'Unit' : 'Units'}`}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
