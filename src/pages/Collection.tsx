import { useState, useMemo, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { formatPrice } from '../data/products';
import type { Product } from '../data/products';
import { useStore } from '../context/StoreContext';
import { resolveCategoryParam } from '../utils/categoryHelper';
import { applySectionOrdersToCatalog, getOrderedCategoryProducts } from '../utils/sectionOrderHelper';
import { ProductSkWatermark } from '../components/ProductSkWatermark';

export default function Collection() {
  const { products, categories: storeCategories, sectionOrders } = useStore();
  const [searchParams] = useSearchParams();
  const catParam = searchParams.get('category');
  const [userSelectedCat, setUserSelectedCat] = useState<string | null>(null);
  const [prevCatParam, setPrevCatParam] = useState(catParam);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [catParam]);

  if (catParam !== prevCatParam) {
    setPrevCatParam(catParam);
    setUserSelectedCat(null);
  }

  // Build filter pills dynamically from StoreContext categories
  const filterTabs = useMemo(() => {
    const catIds = storeCategories.map((c) => c.id);
    return ['All', ...catIds];
  }, [storeCategories]);

  const resolvedParam = useMemo(() => {
    return resolveCategoryParam(catParam, storeCategories);
  }, [catParam, storeCategories]);

  const active = userSelectedCat ?? resolvedParam;
  const setActive = (cat: string) => setUserSelectedCat(cat);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'default' | 'price-asc' | 'price-desc' | 'name'>('default');
  const [viewMode, setViewMode] = useState<'grid' | 'dense'>('grid');

  const filtered = useMemo(() => {
    let result =
      active === 'All'
        ? products
        : products.filter((p) => p.category === active);

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.color.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      );
    }

    if (sortBy === 'price-asc') {
      result = [...result].sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      result = [...result].sort((a, b) => b.price - a.price);
    } else if (sortBy === 'name') {
      result = [...result].sort((a, b) => a.name.localeCompare(b.name));
    } else {
      result = applySectionOrdersToCatalog(result, sectionOrders);
    }

    return result;
  }, [active, products, sectionOrders, searchQuery, sortBy]);

  const getTabLabel = (tab: string) => {
    if (tab === 'Waffles') return 'Waffle Knit';
    const cat = storeCategories.find((c) => c.id === tab);
    return cat ? cat.id : tab;
  };

  const renderProductCard = (product: Product) => (
    <Link
      key={product.id}
      to={`/product/${product.id}`}
      className="group block product-card bg-[#fafafa] border border-black/[0.06] hover:border-black/25 transition-all duration-300 relative"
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

        {product.tag && (
          <span className="absolute top-2.5 left-2.5 bg-black text-white font-mono font-bold text-[8px] uppercase tracking-wider px-2 py-1 shadow-sm z-10">
            {product.tag}
          </span>
        )}

        <span className="absolute bottom-2.5 left-2.5 font-mono text-[8px] text-dark/40 uppercase tracking-widest bg-white/80 px-1.5 py-0.5 z-10">
          {product.category === 'Hoodies'
            ? 'Pure Cotton Hoodie'
            : product.category === 'Waffles'
              ? 'Cotton Blend Waffle'
              : product.category === 'Tees'
                ? 'Boxy Tee'
                : product.category}
        </span>

        <div className="absolute bottom-0 left-0 right-0 p-2 sm:p-3 transform translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] z-20">
          <div className="w-full bg-black text-white py-2 text-center font-mono text-[9px] uppercase tracking-[0.25em] font-bold shadow-md">
            Inspect Unit →
          </div>
        </div>
      </div>

      <div className="p-3 sm:p-4 bg-white border-t border-black/[0.04]">
        <div className="flex justify-between items-start gap-2">
          <div className="min-w-0">
            <h3 className="font-editorial font-normal text-base sm:text-lg tracking-tight text-dark group-hover:underline truncate leading-snug">
              {product.name}
            </h3>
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

  const showSectionSplit = active === 'All' && !searchQuery.trim() && sortBy === 'default';

  return (
    <div className="bg-white text-dark min-h-screen w-full pt-20 sm:pt-32 pb-20">
      {/* Header */}
      <div className="max-w-[1400px] mx-auto px-5 sm:px-10 mb-8 sm:mb-14">
        <div className="flex items-center gap-3 mb-2.5 sm:mb-3">
          <span className="w-6 sm:w-8 h-[1px] bg-black/25" />
          <p className="font-manrope text-[10px] sm:text-[11px] uppercase tracking-[0.3em] sm:tracking-[0.35em] text-dark/50">
            Archive · SS26
          </p>
        </div>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 pb-5 sm:pb-6 border-b border-black/[0.08]">
          <div>
            <h1 className="font-editorial font-light text-4xl sm:text-6xl lg:text-7xl tracking-[-0.02em] leading-[1.02] text-dark mb-2.5">
              The <span className="italic">Collection</span>
            </h1>
            <p className="font-manrope font-light text-xs sm:text-sm text-dark/60 leading-relaxed max-w-2xl">
              Architectural streetwear: 240 GSM Boxy Tees, 240 GSM Cotton Blend Knit Waffles, Pure Cotton 360 GSM Hoodies, Distressed Boxy Cuts &amp; Wide-Leg Joggers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <span className="font-mono text-xs text-dark/50 uppercase tracking-widest tabular-nums">
              Showing <span className="font-bold text-dark">{filtered.length}</span>{' '}
              {filtered.length === 1 ? 'Piece' : 'Pieces'}
            </span>

            <div className="hidden sm:inline-flex border border-black/15 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`px-2.5 py-1.5 uppercase cursor-pointer ${viewMode === 'grid' ? 'bg-black text-white font-bold' : 'text-dark/50 hover:text-black'}`}
              >
                Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode('dense')}
                className={`px-2.5 py-1.5 uppercase border-l border-black/15 cursor-pointer ${viewMode === 'dense' ? 'bg-black text-white font-bold' : 'text-dark/50 hover:text-black'}`}
              >
                Dense
              </button>
            </div>
          </div>
        </div>

        {/* Filters, Search & Sort */}
        <div className="flex flex-col lg:flex-row gap-4 justify-between items-stretch lg:items-center mt-5 pt-1">
          <div className="flex overflow-x-auto sm:flex-wrap gap-2 pb-1 sm:pb-0 -mx-5 px-5 sm:mx-0 sm:px-0 no-scrollbar">
            {filterTabs.map((cat) => {
              const count =
                cat === 'All'
                  ? products.length
                  : products.filter((p) => p.category === cat).length;
              const isSelected = active === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActive(cat)}
                  className={`px-3.5 sm:px-4 py-2 min-h-[40px] font-mono text-[11px] uppercase tracking-wider transition-all duration-300 border flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-black text-white border-black font-bold shadow-sm'
                      : 'bg-white text-dark/65 border-black/15 hover:border-black hover:text-black'
                  }`}
                >
                  <span>{getTabLabel(cat)}</span>
                  <span className={`text-[9px] tabular-nums ${isSelected ? 'text-white/70' : 'text-dark/35'}`}>({count})</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:flex gap-2.5 sm:gap-3 w-full lg:w-auto items-stretch sm:items-center">
            <div className="relative min-w-[200px]">
              <input
                type="text"
                aria-label="Filter silhouettes"
                placeholder="FILTER SILHOUETTES..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#fafafa] border border-black/15 px-3 py-2.5 min-h-[42px] text-xs font-mono uppercase tracking-wider placeholder:text-dark/35 focus:outline-none focus:border-black"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-dark/45 hover:text-black font-mono text-xs p-1 cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'default' | 'price-asc' | 'price-desc' | 'name')}
              className="bg-[#fafafa] border border-black/15 px-3 py-2.5 min-h-[42px] text-xs font-mono uppercase tracking-wider text-dark/75 focus:outline-none focus:border-black cursor-pointer"
            >
              <option value="default">Sort: Archive Order</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name">Name: Alphabetical</option>
            </select>
          </div>
        </div>

        {/* Section Quick Jump Buttons */}
        {showSectionSplit && (
          <div className="flex overflow-x-auto sm:flex-wrap items-center gap-2 sm:gap-3 mt-5 pt-4 border-t border-black/[0.06] font-mono text-xs -mx-5 px-5 sm:mx-0 sm:px-0 no-scrollbar">
            <span className="text-dark/45 uppercase tracking-widest text-[10px] whitespace-nowrap shrink-0">Jump:</span>
            {storeCategories.map((cat, idx) => {
              const catItems = filtered.filter((p) => p.category === cat.id);
              const catAnchor = `cat-${cat.id.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
              return (
                <a
                  key={cat.id}
                  href={`#${catAnchor}`}
                  className="px-3 py-1.5 min-h-[36px] inline-flex items-center bg-[#f5f5f3] hover:bg-black hover:text-white transition-colors border border-black/10 uppercase tracking-wider text-[11px] whitespace-nowrap shrink-0"
                >
                  ↓ {String(idx + 1).padStart(2, '0')}. {cat.id} ({catItems.length})
                </a>
              );
            })}
          </div>
        )}
      </div>

      {/* Product Display */}
      <div className="max-w-[1400px] mx-auto px-5 sm:px-10">
        {showSectionSplit ? (
          <div className="space-y-14 sm:space-y-20">
            {storeCategories.map((cat, idx) => {
              const catItems = getOrderedCategoryProducts(cat.id, filtered, sectionOrders);
              const catAnchor = `cat-${cat.id.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
              return (
                <section
                  key={cat.id}
                  id={catAnchor}
                  className={`scroll-mt-24 sm:scroll-mt-36 ${idx > 0 ? 'pt-6 border-t border-black/10' : ''}`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-black/10 pb-4 mb-6 sm:mb-8">
                    <div>
                      <span className="font-manrope text-[10px] uppercase tracking-[0.28em] sm:tracking-[0.32em] text-dark/45 block mb-1">
                        Chapter {String(idx + 1).padStart(2, '0')} · {cat.sectionSubtitle || cat.subtitle}
                      </span>
                      <h2 className="font-editorial font-light text-3xl sm:text-4xl tracking-[-0.015em] text-dark !mb-0">
                        {cat.name} <span className="italic text-dark/45 text-2xl sm:text-3xl">({catItems.length})</span>
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActive(cat.id)}
                      className="font-manrope text-[11px] uppercase tracking-[0.24em] text-dark/70 hover:text-black border-b border-black/30 hover:border-black self-start sm:self-auto pb-1 cursor-pointer transition-colors"
                    >
                      Isolate {cat.id} →
                    </button>
                  </div>

                  {catItems.length === 0 ? (
                    <div className="border border-dashed border-black/15 p-8 text-center font-mono text-xs text-dark/45">
                      No pieces in {cat.name} yet.
                    </div>
                  ) : (
                    <div
                      className={`grid gap-3 sm:gap-6 ${
                        viewMode === 'dense'
                          ? 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
                          : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
                      }`}
                    >
                      {catItems.map(renderProductCard)}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        ) : (
          <div
            className={`grid gap-4 sm:gap-6 ${
              viewMode === 'dense'
                ? 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
                : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
            }`}
          >
            {filtered.map(renderProductCard)}
          </div>
        )}

        {filtered.length === 0 && active === 'Distressed Boxy Hoodie' && !searchQuery.trim() && (
          <div className="text-center py-16 sm:py-24 px-6 border border-black/10 bg-[#fafaf8]">
            <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-white border border-black/15 p-4 mx-auto mb-6 flex items-center justify-center shadow-sm">
              <img
                src="/assets/aistudio/image_3a4e32e0.png"
                alt="Distressed boxy heavyweight hoodie technical illustration"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain mix-blend-multiply opacity-85"
              />
            </div>
            <p className="font-manrope text-[10px] uppercase tracking-[0.35em] text-dark/45 mb-2">
              Capsule 05 · In Development
            </p>
            <h2 className="font-editorial font-light text-3xl sm:text-4xl tracking-[-0.015em] text-dark mb-3">
              Distressed Boxy Hoodie <span className="italic">Dropping Soon</span>
            </h2>
            <p className="font-manrope font-light text-xs sm:text-sm text-dark/60 max-w-md mx-auto leading-relaxed mb-7">
              Heavyweight raw-hem distressed boxy hoodies are queued for the next syndicate drop. Browse active silhouettes while units are in production.
            </p>
            <button
              type="button"
              onClick={() => {
                setActive('All');
                setSearchQuery('');
              }}
              className="px-6 py-3 bg-black text-white font-manrope text-[11px] uppercase tracking-[0.25em] font-medium hover:bg-dark/85 transition-colors cursor-pointer"
            >
              Browse Active Silhouettes →
            </button>
          </div>
        )}

        {filtered.length === 0 && active === 'Joggers' && !searchQuery.trim() && (
          <div className="text-center py-16 sm:py-24 px-6 border border-black/10 bg-[#fafaf8]">
            <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-white border border-black/15 p-4 mx-auto mb-6 flex items-center justify-center shadow-sm">
              <img
                src="/assets/aistudio/image_de2420f5.png"
                alt="Heavyweight jogger technical illustration"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain mix-blend-multiply opacity-85"
              />
            </div>
            <p className="font-manrope text-[10px] uppercase tracking-[0.35em] text-dark/45 mb-2">
              Capsule 04 · In Development
            </p>
            <h2 className="font-editorial font-light text-3xl sm:text-4xl tracking-[-0.015em] text-dark mb-3">
              Joggers <span className="italic">Dropping Soon</span>
            </h2>
            <p className="font-manrope font-light text-xs sm:text-sm text-dark/60 max-w-md mx-auto leading-relaxed mb-7">
              Heavyweight wide-cut joggers are queued for the next syndicate drop. Browse active silhouettes while units are in production.
            </p>
            <button
              type="button"
              onClick={() => {
                setActive('All');
                setSearchQuery('');
              }}
              className="px-6 py-3 bg-black text-white font-manrope text-[11px] uppercase tracking-[0.25em] font-medium hover:bg-dark/85 transition-colors cursor-pointer"
            >
              Browse Active Silhouettes →
            </button>
          </div>
        )}

        {filtered.length === 0 &&
          ((active !== 'Joggers' && active !== 'Distressed Boxy Hoodie') || Boolean(searchQuery.trim())) && (
          <div className="text-center py-24 border border-dashed border-black/15 bg-[#fafafa]">
            <p className="font-manrope text-[10px] uppercase tracking-[0.32em] text-dark/45 mb-2">Archive Empty</p>
            <p className="font-editorial font-light text-2xl sm:text-3xl text-dark mb-4">No silhouettes matching your query.</p>
            <button
              type="button"
              onClick={() => {
                setActive('All');
                setSearchQuery('');
              }}
              className="font-mono text-xs uppercase tracking-widest text-black underline underline-offset-4 cursor-pointer"
            >
              Clear All Filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
