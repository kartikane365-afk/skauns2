import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../data/products';
import { playTactileClick } from '../utils/audio';
import { ProductSkWatermark } from '../components/ProductSkWatermark';

export default function Trending() {
  const { trendingProducts, categories } = useStore();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categoryTabs = useMemo(() => {
    const activeCats = new Set(trendingProducts.map((p) => p.category));
    const ordered = categories.map((c) => c.id).filter((id) => activeCats.has(id));
    for (const c of activeCats) {
      if (!ordered.includes(c)) ordered.push(c);
    }
    return ['All', ...ordered];
  }, [trendingProducts, categories]);

  const filtered = useMemo(() => {
    if (selectedCategory === 'All') return trendingProducts;
    return trendingProducts.filter((p) => p.category === selectedCategory);
  }, [trendingProducts, selectedCategory]);

  return (
    <div className="bg-white text-dark min-h-screen w-full pt-20 sm:pt-32 pb-20">
      <div className="max-w-[1400px] mx-auto px-5 sm:px-10">
        <div className="flex items-center gap-3 mb-2.5 sm:mb-3">
          <span className="w-6 sm:w-8 h-[1px] bg-black/25" />
          <p className="font-manrope text-[10px] sm:text-[11px] uppercase tracking-[0.3em] sm:tracking-[0.35em] text-dark/50">
            Syndicate Rotation · SS26
          </p>
        </div>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-black/[0.08] mb-6 sm:mb-8">
          <div>
            <h1 className="font-editorial font-light text-4xl sm:text-6xl lg:text-7xl tracking-[-0.02em] leading-[1.02] text-dark mb-2.5">
              Trending <span className="italic">Now</span>
            </h1>
            <p className="font-manrope font-light text-xs sm:text-sm text-dark/60 max-w-xl leading-relaxed">
              Most wanted heavyweight cuts in active rotation, ranked and sequenced directly by SKAUNS studio command.
            </p>
          </div>
          <div className="flex items-center gap-4 font-mono text-xs">
            <span className="text-dark/50 uppercase tracking-widest tabular-nums">
              Showing <strong className="text-dark">{filtered.length}</strong>{' '}
              {filtered.length === 1 ? 'Piece' : 'Pieces'}
            </span>
            <Link
              to="/collection"
              onClick={() => playTactileClick()}
              className="border border-black/20 hover:border-black px-3.5 py-2 uppercase tracking-wider font-bold transition-colors"
            >
              Full Archive →
            </Link>
          </div>
        </div>

        {/* Category Filter Tabs */}
        {categoryTabs.length > 1 && (
          <div className="flex flex-wrap gap-2 mb-8">
            {categoryTabs.map((tab) => {
              const count =
                tab === 'All'
                  ? trendingProducts.length
                  : trendingProducts.filter((p) => p.category === tab).length;
              const isSelected = selectedCategory === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    playTactileClick();
                    setSelectedCategory(tab);
                  }}
                  className={`px-4 py-2 min-h-[40px] font-mono text-[11px] uppercase tracking-wider border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-black text-white border-black font-bold'
                      : 'bg-white text-dark/70 border-black/15 hover:border-black hover:text-black'
                  }`}
                >
                  {tab} ({count})
                </button>
              );
            })}
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="text-center py-20 border border-dashed border-black/15 bg-[#fafafa]">
            <p className="font-manrope text-[10px] uppercase tracking-[0.32em] text-dark/45 mb-2">Rotation Empty</p>
            <p className="font-editorial font-light text-2xl sm:text-3xl text-dark mb-4">
              No trending pieces selected yet.
            </p>
            <Link
              to="/collection"
              className="inline-block bg-black text-white px-6 py-3 font-manrope text-[11px] uppercase tracking-[0.24em] font-medium"
            >
              Browse Full Collection →
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
            {filtered.map((product) => {
              const globalRank = trendingProducts.findIndex((p) => p.id === product.id) + 1;
              return (
                <Link
                  key={product.id}
                  to={`/product/${product.id}`}
                  onClick={() => playTactileClick()}
                  className="group block bg-[#fafafa] border border-black/[0.06] hover:border-black/25 transition-all duration-300 relative"
                >
                  <div className="aspect-[3/4] bg-[#f5f5f3] overflow-hidden relative flex items-center justify-center p-2.5">
                    <div className="relative w-full h-full group-hover:scale-[1.04] transition-transform duration-500 ease-out">
                      <img
                        src={product.image}
                        alt={product.name}
                        className="w-full h-full object-contain grayscale-[10%] group-hover:grayscale-0 transition-[filter] duration-500 ease-out"
                      />
                      {product.images && product.images.length > 1 && (
                        <img
                          src={product.images[1]}
                          alt={`${product.name} alternate view`}
                          className="absolute inset-0 w-full h-full object-contain opacity-0 group-hover:opacity-100 transition-opacity duration-500 ease-out pointer-events-none"
                        />
                      )}
                      <ProductSkWatermark />
                    </div>
                    <span className="absolute top-2.5 left-2.5 bg-black text-white font-mono font-bold text-[9px] uppercase tracking-widest px-2 py-1 z-10 tabular-nums shadow-sm">
                      #{String(globalRank).padStart(2, '0')}
                    </span>
                    {product.tag && (
                      <span className="hidden sm:inline-block absolute top-2.5 right-2.5 bg-white/90 text-dark border border-black/15 font-mono text-[8px] uppercase tracking-wider px-2 py-0.5 z-10 max-w-[130px] truncate">
                        {product.tag}
                      </span>
                    )}
                    <div className="hidden sm:block absolute bottom-0 left-0 right-0 p-2.5 transform translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] z-20">
                      <div className="w-full bg-black text-white py-2 text-center font-mono text-[9px] uppercase tracking-[0.25em] font-bold shadow-md">
                        Inspect Unit →
                      </div>
                    </div>
                  </div>
                  <div className="p-3 sm:p-4 bg-white border-t border-black/[0.04]">
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <h2 className="font-editorial font-normal text-base sm:text-lg tracking-tight text-dark group-hover:underline truncate !mb-0 leading-snug">
                          {product.name}
                        </h2>
                        <p className="font-manrope text-[9px] sm:text-[10px] text-dark/45 uppercase tracking-[0.2em] mt-0.5 truncate">
                          {product.color}
                        </p>
                      </div>
                      <p className="font-manrope text-dark font-medium text-xs sm:text-sm whitespace-nowrap tabular-nums">
                        {formatPrice(product.price)}
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
