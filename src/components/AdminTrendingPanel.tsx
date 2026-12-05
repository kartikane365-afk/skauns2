import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../data/products';

interface AdminTrendingPanelProps {
  onToast: (msg: string) => void;
}

export function AdminTrendingPanel({ onToast }: AdminTrendingPanelProps) {
  const {
    products,
    categories,
    trendingProducts,
    trendingIds,
    trendingCloudStatus,
    toggleTrendingItem,
    moveTrendingItem,
    reorderTrendingItem,
    setTrendingOrder,
    resetTrendingDefaults,
    syncAllOrdersAndTrendingToCloud,
  } = useStore();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [syncingCloud, setSyncingCloud] = useState(false);

  const reportSyncResult = (label: string, res: { cloudSynced: boolean; error?: string }) => {
    if (res.cloudSynced) {
      onToast(`${label} — synced to Cloud Firestore`);
    } else if (res.error) {
      onToast(`${label} (${res.error})`);
    } else {
      onToast(label);
    }
  };

  const handleSyncAllToCloud = async () => {
    if (syncingCloud) return;
    setSyncingCloud(true);
    try {
      const res = await syncAllOrdersAndTrendingToCloud();
      if (res.success) {
        onToast('Synced Trending list & all category orders to Cloud Firestore!');
      } else {
        onToast(res.error || 'Sign in with your Master Admin account to sync to Cloud Firestore.');
      }
    } finally {
      setSyncingCloud(false);
    }
  };

  const handleToggle = async (productId: string, name: string, currentlyIncluded: boolean) => {
    const res = await toggleTrendingItem(productId);
    reportSyncResult(
      currentlyIncluded ? `Removed "${name}" from Trending` : `Added "${name}" to Trending`,
      res
    );
  };

  const handleMove = async (
    productId: string,
    name: string,
    direction: 'up' | 'down' | 'top' | 'bottom'
  ) => {
    const res = await moveTrendingItem(productId, direction);
    reportSyncResult(`Reordered "${name}"`, res);
  };

  const handleJumpIndex = async (productId: string, name: string, targetIdx: number) => {
    const res = await reorderTrendingItem(productId, targetIdx);
    reportSyncResult(`Moved "${name}" to #${targetIdx + 1}`, res);
  };

  const handleDropOnRow = async (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      return;
    }
    const targetIdx = trendingProducts.findIndex((p) => p.id === targetId);
    setDraggedId(null);
    if (targetIdx === -1) return;
    const draggedName = products.find((p) => p.id === draggedId)?.name || draggedId;
    await handleJumpIndex(draggedId, draggedName, targetIdx);
  };

  const filteredCatalog = products.filter((p) => {
    const matchCat = catFilter === 'ALL' || p.category === catFilter;
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.id.toLowerCase().includes(q) ||
      p.color.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  return (
    <div className="space-y-6 font-mono text-xs">
      {/* Status & Controls Banner */}
      <div className="bg-white border border-black/15 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-[10px] uppercase tracking-[0.28em] text-dark/50">
              // CURATED HOMEPAGE &amp; /TRENDING SEQUENCE
            </span>
            <span
              className={`text-[9px] uppercase tracking-wider px-2 py-0.5 font-bold ${
                trendingCloudStatus === 'synced'
                  ? 'bg-emerald-500/15 text-emerald-800 border border-emerald-500/30'
                  : trendingCloudStatus === 'rules-pending'
                  ? 'bg-amber-500/20 text-amber-900 border border-amber-500/40'
                  : 'bg-black/5 text-dark/70 border border-black/15'
              }`}
            >
              {trendingCloudStatus === 'synced'
                ? '● Cloud Firestore Synced'
                : trendingCloudStatus === 'rules-pending'
                ? '◐ Admin Sign-In Required for Cloud Sync'
                : '○ Local Browser Storage'}
            </span>
          </div>
          <h2 className="font-syne font-black text-xl sm:text-2xl uppercase text-dark !mb-0">
            Trending Rotation Manager ({trendingProducts.length} Active)
          </h2>
          <p className="text-[11px] text-dark/60 mt-1">
            Choose which products appear in the Trending section below the Manifesto banner and arrange their exact #01–#{Math.max(1, trendingProducts.length)} order.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncingCloud}
            onClick={() => void handleSyncAllToCloud()}
            className="bg-emerald-700 text-white border border-emerald-800 px-3.5 py-2 uppercase font-bold hover:bg-emerald-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {syncingCloud ? 'Syncing to Cloud…' : '☁ Sync Trending & All Orders to Cloud'}
          </button>
          <Link
            to="/trending"
            className="border border-black/25 px-3.5 py-2 uppercase font-bold hover:border-black transition-colors"
          >
            Preview /trending ↗
          </Link>
          <button
            type="button"
            onClick={async () => {
              const res = await resetTrendingDefaults();
              reportSyncResult('Restored default Trending sequence', res);
            }}
            className="border border-black px-3.5 py-2 uppercase font-bold hover:bg-black hover:text-white transition-colors cursor-pointer"
          >
            Reset Curated Defaults
          </button>
          <button
            type="button"
            disabled={trendingProducts.length === 0}
            onClick={async () => {
              const res = await setTrendingOrder([]);
              reportSyncResult('Cleared Trending lineup', res);
            }}
            className="border border-red-200 text-red-700 px-3.5 py-2 uppercase font-bold hover:bg-red-600 hover:text-white transition-colors disabled:opacity-30 cursor-pointer"
          >
            Clear All
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: ACTIVE SEQUENCE */}
        <div className="lg:col-span-6 bg-white border-2 border-black p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-black/10 pb-3">
            <div>
              <h3 className="font-syne font-black text-lg uppercase text-dark !mb-0">
                Active Sequence ({trendingProducts.length})
              </h3>
              <p className="text-[10px] text-dark/50 uppercase tracking-wider mt-0.5">
                Drag rows, pick # position, or use ↑ ↓ arrows
              </p>
            </div>
            <span className="text-[10px] bg-black text-white px-2 py-1 uppercase font-bold tracking-wider">
              First 8 Show on Home
            </span>
          </div>

          {trendingProducts.length === 0 ? (
            <div className="border border-dashed border-black/20 p-8 text-center text-dark/50">
              No products are featured in Trending yet. Add items from the Catalog Picker on the right.
            </div>
          ) : (
            <div className="space-y-2.5">
              {trendingProducts.map((product, idx) => (
                <div
                  key={product.id}
                  draggable
                  onDragStart={() => setDraggedId(product.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => void handleDropOnRow(product.id)}
                  onDragEnd={() => setDraggedId(null)}
                  className={`border p-3 flex items-center justify-between gap-3 transition-colors ${
                    draggedId === product.id
                      ? 'border-black bg-amber-50/60 opacity-60'
                      : 'border-black/15 bg-[#fafafa] hover:border-black'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      title="Drag to reorder"
                      className="cursor-grab text-dark/35 hover:text-black select-none font-bold px-1"
                    >
                      ⋮⋮
                    </span>

                    <select
                      aria-label={`Sequence position for ${product.name}`}
                      value={idx}
                      onChange={(e) => void handleJumpIndex(product.id, product.name, Number(e.target.value))}
                      className="bg-black text-white font-bold text-[11px] px-2 py-1 cursor-pointer tabular-nums"
                    >
                      {trendingProducts.map((_, posIdx) => (
                        <option key={posIdx} value={posIdx}>
                          #{String(posIdx + 1).padStart(2, '0')}
                        </option>
                      ))}
                    </select>

                    <img
                      src={product.image}
                      alt={product.name}
                      className="w-11 h-14 object-contain bg-white border border-black/10 p-0.5 shrink-0"
                    />

                    <div className="min-w-0">
                      <p className="font-syne font-bold text-xs sm:text-sm uppercase text-dark truncate">
                        {product.name}
                      </p>
                      <p className="text-[10px] text-dark/50 uppercase truncate">
                        {product.category} • {formatPrice(product.price)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 text-[10px]">
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label={`Move ${product.name} to top`}
                      onClick={() => void handleMove(product.id, product.name, 'top')}
                      className="border border-black/20 bg-white px-2 py-1.5 uppercase font-bold hover:bg-black hover:text-white disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                      title="Move to #1"
                    >
                      Top
                    </button>
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label={`Move ${product.name} up`}
                      onClick={() => void handleMove(product.id, product.name, 'up')}
                      className="border border-black/20 bg-white px-2 py-1.5 font-bold hover:bg-black hover:text-white disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                      title="Move up"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={idx === trendingProducts.length - 1}
                      aria-label={`Move ${product.name} down`}
                      onClick={() => void handleMove(product.id, product.name, 'down')}
                      className="border border-black/20 bg-white px-2 py-1.5 font-bold hover:bg-black hover:text-white disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                      title="Move down"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${product.name} from trending`}
                      onClick={() => void handleToggle(product.id, product.name, true)}
                      className="border border-red-200 bg-white text-red-700 px-2 py-1.5 font-bold hover:bg-red-600 hover:text-white cursor-pointer"
                      title="Remove from Trending"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: CATALOG PICKER */}
        <div className="lg:col-span-6 bg-white border border-black/15 p-5 space-y-4">
          <div className="border-b border-black/10 pb-3">
            <h3 className="font-syne font-black text-lg uppercase text-dark !mb-1">
              Catalog Selector ({filteredCatalog.length} Units)
            </h3>
            <div className="flex flex-col sm:flex-row gap-2.5 mt-2">
              <input
                type="text"
                aria-label="Search catalog for trending"
                placeholder="Search product name, ID, color..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="flex-1 bg-[#fafafa] border border-black/20 px-3 py-2 text-xs focus:outline-none focus:border-black"
              />
              <select
                aria-label="Filter catalog by category"
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="bg-[#fafafa] border border-black/20 px-3 py-2 text-xs uppercase focus:outline-none focus:border-black"
              >
                <option value="ALL">All ({products.length})</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({products.filter((p) => p.category === c.id).length})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="max-h-[620px] overflow-y-auto pr-1 space-y-2">
            {filteredCatalog.map((product) => {
              const rankIdx = trendingIds.indexOf(product.id);
              const isFeatured = rankIdx !== -1;
              return (
                <div
                  key={product.id}
                  className={`border p-3 flex items-center justify-between gap-3 transition-colors ${
                    isFeatured ? 'border-black bg-[#f7f7f4]' : 'border-black/10 bg-white hover:border-black/40'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={product.image}
                      alt={product.name}
                      className="w-11 h-14 object-contain bg-[#f4f4f1] border border-black/10 p-0.5 shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="text-[9px] uppercase tracking-widest text-dark/45 block">
                        {product.category} • {product.color}
                      </span>
                      <p className="font-syne font-bold text-xs sm:text-sm uppercase text-dark truncate">
                        {product.name}
                      </p>
                      <p className="text-[11px] font-bold text-dark">{formatPrice(product.price)}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label={
                      isFeatured
                        ? `Remove ${product.name} from trending`
                        : `Add ${product.name} to trending`
                    }
                    onClick={() => void handleToggle(product.id, product.name, isFeatured)}
                    className={`px-3 py-2 uppercase font-bold text-[10px] tracking-wider whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                      isFeatured
                        ? 'bg-black text-white border-black hover:bg-red-700 hover:border-red-700'
                        : 'bg-white text-dark border-black/25 hover:bg-black hover:text-white hover:border-black'
                    }`}
                  >
                    {isFeatured ? `✓ #${String(rankIdx + 1).padStart(2, '0')} Remove` : '+ Add Trending'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
