import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../data/products';
import { buildSequenceFromPicks, formatOrdinal } from '../utils/sectionOrderHelper';

interface AdminSectionLeadManagerProps {
  onToast: (msg: string) => void;
  compact?: boolean;
}

export function AdminSectionLeadManager({ onToast, compact = false }: AdminSectionLeadManagerProps) {
  const {
    categories,
    sectionOrders,
    sectionOrdersCloudStatus,
    getSectionProducts,
    setSectionFirstItem,
    setSectionOrder,
    moveSectionItem,
    reorderSectionItem,
    resetSectionOrder,
    syncAllOrdersAndTrendingToCloud,
  } = useStore();

  // In full mode, default the 1st category open immediately so full 1st/2nd/3rd ordering is one glance away.
  // In compact mode (Products tab), clicking "Order 1st, 2nd, 3rd..." on any category opens the full editor inline.
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(() =>
    compact ? null : categories[0]?.id ?? null
  );
  const [quickPickMode, setQuickPickMode] = useState(false);
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);
  const [syncingAllCloud, setSyncingAllCloud] = useState(false);

  const handleSyncAllCloud = async () => {
    if (syncingAllCloud) return;
    setSyncingAllCloud(true);
    try {
      const res = await syncAllOrdersAndTrendingToCloud();
      if (res.success) {
        onToast('Synced Trending list & all category orders to Cloud Firestore!');
      } else {
        onToast(res.error || 'Sign in with your Master Admin account to sync to Cloud Firestore.');
      }
    } finally {
      setSyncingAllCloud(false);
    }
  };

  const reportResult = (label: string, res: { cloudSynced: boolean; error?: string }) => {
    if (res.cloudSynced) {
      onToast(`${label} — synced to Cloud Firestore`);
    } else if (res.error) {
      onToast(`${label} (${res.error})`);
    } else {
      onToast(label);
    }
  };

  const openCategoryEditor = (catId: string) => {
    setActiveCategoryId((prev) => (prev === catId && compact ? null : catId));
    setQuickPickMode(false);
    setPickedIds([]);
    setDraggedId(null);
    setDragOverIdx(null);
  };

  const statusBadge = (
    <span
      className={`text-[9px] uppercase tracking-wider px-2 py-0.5 font-bold ${
        sectionOrdersCloudStatus === 'synced'
          ? 'bg-emerald-500/15 text-emerald-800 border border-emerald-500/30'
          : sectionOrdersCloudStatus === 'rules-pending'
          ? 'bg-amber-500/20 text-amber-900 border border-amber-500/40'
          : 'bg-black/5 text-dark/70 border border-black/15'
      }`}
    >
      {sectionOrdersCloudStatus === 'synced'
        ? '● Cloud Firestore Synced'
        : sectionOrdersCloudStatus === 'rules-pending'
        ? '◐ Admin Sign-In Required for Cloud Sync'
        : '○ Local Browser Storage'}
    </span>
  );

  const activeCategory = categories.find((c) => c.id === activeCategoryId) ?? null;
  const activeItems = activeCategory ? getSectionProducts(activeCategory.id) : [];
  const activeHasCustomOrder = activeCategory ? Boolean(sectionOrders[activeCategory.id]?.length) : false;

  const toggleQuickPickProduct = (productId: string) => {
    setPickedIds((prev) => {
      if (prev.includes(productId)) {
        return prev.filter((id) => id !== productId);
      }
      return [...prev, productId];
    });
  };

  const handleSaveQuickPicks = async () => {
    if (!activeCategory || pickedIds.length === 0) return;
    setSavingOrder(true);
    try {
      const completeIds = buildSequenceFromPicks(
        pickedIds,
        activeItems.map((p) => p.id)
      );
      const res = await setSectionOrder(activeCategory.id, completeIds);
      reportResult(
        `Saved complete 1st–${formatOrdinal(completeIds.length)} order for ${activeCategory.name}`,
        res
      );
      setQuickPickMode(false);
      setPickedIds([]);
    } finally {
      setSavingOrder(false);
    }
  };

  const handleDropOnSlot = async (targetIdx: number) => {
    if (!activeCategory || !draggedId) return;
    const moving = activeItems.find((p) => p.id === draggedId);
    setDraggedId(null);
    setDragOverIdx(null);
    const res = await reorderSectionItem(activeCategory.id, draggedId, targetIdx);
    reportResult(
      `Placed "${moving?.name || draggedId}" at ${formatOrdinal(targetIdx + 1)} in ${activeCategory.name}`,
      res
    );
  };

  const renderFullOrderEditor = () => {
    if (!activeCategory) return null;

    const nextSlotNumber = pickedIds.length + 1;
    const allPicked = pickedIds.length === activeItems.length && activeItems.length > 0;

    return (
      <div className="border-2 border-black bg-[#fafafa] p-4 sm:p-5 space-y-4">
        {/* Active Category Editor Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-black/15 pb-3.5">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-0.5">
              <span className="text-[10px] uppercase tracking-[0.24em] text-dark/55 font-bold">
                Full Category Sequence · {activeItems.length} Products
              </span>
              {activeHasCustomOrder && (
                <span className="bg-black text-white text-[8px] uppercase px-1.5 py-0.5 font-bold tracking-wider">
                  Custom Order Live
                </span>
              )}
            </div>
            <h3 className="font-syne font-black text-lg sm:text-xl uppercase text-dark !mb-0">
              {activeCategory.name} — 1st, 2nd, 3rd … {formatOrdinal(Math.max(1, activeItems.length))}
            </h3>
            <p className="text-[11px] text-dark/60 mt-0.5">
              {quickPickMode
                ? 'Click products below in the exact order you want them displayed (1st, then 2nd, then 3rd…), then click Save Order.'
                : 'Drag rows, pick an exact rank (1st, 2nd, 3rd…), use ↑/↓ arrows, or switch to Quick-Pick Mode to tap the entire sequence in order.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setQuickPickMode((prev) => !prev);
                setPickedIds([]);
              }}
              className={`px-3.5 py-2 text-[10px] uppercase font-bold tracking-wider border transition-colors cursor-pointer ${
                quickPickMode
                  ? 'bg-amber-400 text-black border-black hover:bg-amber-300'
                  : 'bg-black text-white border-black hover:bg-black/85'
              }`}
            >
              {quickPickMode ? '← Back to List Editor' : '⚡ Quick Pick (1st → 2nd → 3rd…)'}
            </button>

            {activeHasCustomOrder && !quickPickMode && (
              <button
                type="button"
                onClick={async () => {
                  const res = await resetSectionOrder(activeCategory.id);
                  reportResult(`Restored default order for ${activeCategory.name}`, res);
                }}
                className="border border-red-300 bg-white text-red-700 px-3 py-2 text-[10px] uppercase font-bold hover:bg-red-600 hover:text-white transition-colors cursor-pointer"
              >
                Reset Default
              </button>
            )}

            {compact && (
              <button
                type="button"
                onClick={() => {
                  setActiveCategoryId(null);
                  setQuickPickMode(false);
                  setPickedIds([]);
                }}
                className="border border-black/25 bg-white text-dark px-3 py-2 text-[10px] uppercase font-bold hover:bg-black hover:text-white transition-colors cursor-pointer"
              >
                ✕ Close
              </button>
            )}
          </div>
        </div>

        {activeItems.length === 0 ? (
          <div className="bg-white border border-dashed border-black/20 py-10 text-center text-xs text-dark/50">
            No products in {activeCategory.name} yet.
          </div>
        ) : quickPickMode ? (
          /* ── QUICK-PICK MODE: Tap products in exact 1st, 2nd, 3rd... order ── */
          <div className="space-y-4">
            <div className="bg-black text-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-[10px] uppercase tracking-[0.22em] text-white/65">
                  {allPicked
                    ? `All ${activeItems.length} positions assigned — ready to publish`
                    : `Click product for ${formatOrdinal(nextSlotNumber)} position (${pickedIds.length} of ${activeItems.length} picked)`}
                </p>
                {pickedIds.length > 0 && (
                  <p className="text-[11px] text-white/90 truncate max-w-2xl">
                    {pickedIds
                      .slice(0, 6)
                      .map((id, i) => {
                        const prod = activeItems.find((p) => p.id === id);
                        return `${formatOrdinal(i + 1)}: ${prod?.name || id}`;
                      })
                      .join(' → ')}
                    {pickedIds.length > 6 ? ` → +${pickedIds.length - 6} more` : ''}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={pickedIds.length === 0}
                  onClick={() => setPickedIds((prev) => prev.slice(0, -1))}
                  className="border border-white/30 px-2.5 py-1.5 text-[10px] uppercase font-bold text-white hover:bg-white hover:text-black disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                >
                  Undo
                </button>
                <button
                  type="button"
                  disabled={pickedIds.length === 0}
                  onClick={() => setPickedIds([])}
                  className="border border-white/30 px-2.5 py-1.5 text-[10px] uppercase font-bold text-white hover:bg-white hover:text-black disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                >
                  Clear
                </button>
                <button
                  type="button"
                  disabled={pickedIds.length === 0 || savingOrder}
                  onClick={handleSaveQuickPicks}
                  className="bg-emerald-400 text-black px-4 py-1.5 text-[10px] uppercase font-black tracking-wider hover:bg-emerald-300 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                >
                  {savingOrder
                    ? 'Saving…'
                    : `Save Full Order (${pickedIds.length}/${activeItems.length})`}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 max-h-[520px] overflow-y-auto pr-1">
              {activeItems.map((product) => {
                const pickedPos = pickedIds.indexOf(product.id);
                const isPicked = pickedPos !== -1;
                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => toggleQuickPickProduct(product.id)}
                    className={`text-left border-2 p-2.5 transition-all cursor-pointer relative flex flex-col gap-2 ${
                      isPicked
                        ? 'border-black bg-white shadow-md ring-2 ring-black/15'
                        : 'border-black/15 bg-white hover:border-black'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-[10px] uppercase font-black px-2 py-0.5 tabular-nums ${
                          isPicked
                            ? 'bg-black text-white'
                            : 'bg-[#f1f1ee] text-dark/60 border border-black/10'
                        }`}
                      >
                        {isPicked ? `★ ${formatOrdinal(pickedPos + 1)}` : `Pick as ${formatOrdinal(nextSlotNumber)}`}
                      </span>
                      <span className="text-[10px] text-dark/55 tabular-nums">{formatPrice(product.price)}</span>
                    </div>

                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={product.image}
                        alt={product.name}
                        className="w-11 h-14 object-contain bg-[#f5f5f3] border border-black/10 p-0.5 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-syne font-bold text-[11px] uppercase text-dark leading-tight line-clamp-2">
                          {product.name}
                        </p>
                        <p className="text-[9px] text-dark/50 truncate mt-0.5">{product.color}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          /* ── STANDARD FULL-SEQUENCE EDITOR: 1st, 2nd, 3rd... Nth with rank select, drag-and-drop & arrows ── */
          <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
            {activeItems.map((product, posIdx) => {
              const ordinalLabel = formatOrdinal(posIdx + 1);
              const isDropTarget = dragOverIdx === posIdx && draggedId !== product.id;

              return (
                <div
                  key={product.id}
                  draggable
                  onDragStart={() => setDraggedId(product.id)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverIdx(posIdx);
                  }}
                  onDragLeave={() => {
                    if (dragOverIdx === posIdx) setDragOverIdx(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    void handleDropOnSlot(posIdx);
                  }}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setDragOverIdx(null);
                  }}
                  className={`border p-2.5 sm:p-3 flex flex-wrap items-center justify-between gap-2.5 transition-all ${
                    isDropTarget
                      ? 'bg-amber-50 border-black border-dashed ring-2 ring-amber-400'
                      : posIdx === 0
                      ? 'bg-white border-black ring-1 ring-black/20'
                      : 'bg-white border-black/12 hover:border-black/40'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span
                      title="Drag to reorder"
                      className="text-dark/35 hover:text-black cursor-grab active:cursor-grabbing select-none font-bold px-1 text-sm"
                    >
                      ⋮⋮
                    </span>

                    <select
                      aria-label={`Set rank for ${product.name} in ${activeCategory.name}`}
                      value={posIdx}
                      onChange={async (e) => {
                        const targetIdx = Number(e.target.value);
                        const res = await reorderSectionItem(activeCategory.id, product.id, targetIdx);
                        reportResult(
                          `Moved "${product.name}" to ${formatOrdinal(targetIdx + 1)} in ${activeCategory.name}`,
                          res
                        );
                      }}
                      className={`font-bold text-[11px] px-2.5 py-1.5 cursor-pointer tabular-nums min-w-[4.5rem] ${
                        posIdx < 3
                          ? 'bg-black text-white border border-black'
                          : 'bg-[#f4f4f1] text-dark border border-black/25 hover:border-black'
                      }`}
                    >
                      {activeItems.map((_, n) => (
                        <option key={n} value={n}>
                          {formatOrdinal(n + 1)}
                        </option>
                      ))}
                    </select>

                    <img
                      src={product.image}
                      alt={product.name}
                      className="w-10 h-12 object-contain bg-[#f5f5f3] border border-black/10 p-0.5 shrink-0"
                    />

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-syne font-bold text-xs uppercase text-dark truncate">
                          {product.name}
                        </p>
                        {posIdx < 3 && (
                          <span className="hidden sm:inline-block text-[8px] uppercase tracking-wider px-1.5 py-0.5 bg-black/5 border border-black/15 text-dark/70 font-bold">
                            {ordinalLabel} Slot
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-dark/50 truncate">
                        {product.color} • {formatPrice(product.price)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 text-[10px] shrink-0">
                    {posIdx === 0 ? (
                      <span className="bg-emerald-700 text-white px-2.5 py-1.5 uppercase font-bold tracking-wider">
                        ★ 1st
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await setSectionFirstItem(activeCategory.id, product.id);
                          reportResult(`"${product.name}" set as 1st in ${activeCategory.name}`, res);
                        }}
                        className="bg-black text-white px-2.5 py-1.5 uppercase font-bold hover:bg-black/80 cursor-pointer"
                      >
                        1st
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={posIdx === 0}
                      aria-label={`Move ${product.name} up in ${activeCategory.name}`}
                      onClick={async () => {
                        const res = await moveSectionItem(activeCategory.id, product.id, 'up');
                        reportResult(
                          `Moved "${product.name}" to ${formatOrdinal(posIdx)} in ${activeCategory.name}`,
                          res
                        );
                      }}
                      className="border border-black/20 bg-white px-2.5 py-1.5 font-bold hover:bg-black hover:text-white disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                    >
                      ↑
                    </button>

                    <button
                      type="button"
                      disabled={posIdx === activeItems.length - 1}
                      aria-label={`Move ${product.name} down in ${activeCategory.name}`}
                      onClick={async () => {
                        const res = await moveSectionItem(activeCategory.id, product.id, 'down');
                        reportResult(
                          `Moved "${product.name}" to ${formatOrdinal(posIdx + 2)} in ${activeCategory.name}`,
                          res
                        );
                      }}
                      className="border border-black/20 bg-white px-2.5 py-1.5 font-bold hover:bg-black hover:text-white disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                    >
                      ↓
                    </button>

                    <button
                      type="button"
                      disabled={posIdx === activeItems.length - 1}
                      aria-label={`Move ${product.name} to last in ${activeCategory.name}`}
                      onClick={async () => {
                        const res = await moveSectionItem(activeCategory.id, product.id, 'bottom');
                        reportResult(
                          `Moved "${product.name}" to ${formatOrdinal(activeItems.length)} (Last) in ${activeCategory.name}`,
                          res
                        );
                      }}
                      className="border border-black/20 bg-white px-2 py-1.5 uppercase font-bold hover:bg-black hover:text-white disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                    >
                      Last
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  if (compact) {
    return (
      <div className="bg-white border border-black/15 p-4 font-mono text-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 pb-2.5">
          <div>
            <span className="text-[9px] uppercase tracking-[0.28em] text-dark/45 block">
              // CATEGORY DISPLAY ORDER (1ST, 2ND, 3RD … ALL PRODUCTS)
            </span>
            <h3 className="font-syne font-black text-base uppercase text-dark !mb-0">
              Complete Category Order Manager
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {statusBadge}
            <button
              type="button"
              disabled={syncingAllCloud}
              onClick={() => void handleSyncAllCloud()}
              className="bg-emerald-700 text-white px-3 py-1.5 text-[10px] uppercase font-bold tracking-wider hover:bg-emerald-800 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {syncingAllCloud ? 'Syncing…' : '☁ Sync All Orders to Cloud'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {categories.map((cat, idx) => {
            const items = getSectionProducts(cat.id);
            const isOpen = activeCategoryId === cat.id;
            const previewTop3 = items.slice(0, 3);
            return (
              <div
                key={cat.id}
                className={`border p-3 flex flex-col justify-between gap-2.5 transition-colors ${
                  isOpen ? 'border-black bg-white ring-1 ring-black' : 'border-black/15 bg-[#fafafa]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[9px] uppercase tracking-widest text-dark/55 font-bold truncate">
                    {String(idx + 1).padStart(2, '0')} · {cat.name}
                  </span>
                  <span className="text-[9px] text-dark/45 font-bold shrink-0">{items.length}</span>
                </div>

                {previewTop3.length > 0 ? (
                  <div className="space-y-1">
                    {previewTop3.map((p, rankIdx) => (
                      <div key={p.id} className="flex items-center gap-2 min-w-0">
                        <span
                          className={`text-[8px] uppercase font-black px-1.5 py-0.5 shrink-0 tabular-nums ${
                            rankIdx === 0 ? 'bg-black text-white' : 'bg-black/10 text-dark/80'
                          }`}
                        >
                          {formatOrdinal(rankIdx + 1)}
                        </span>
                        <p className="text-[10px] text-dark truncate">{p.name}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[10px] text-dark/45 italic">No products yet.</p>
                )}

                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openCategoryEditor(cat.id)}
                    className={`w-full py-2 px-2.5 text-[10px] uppercase font-bold tracking-wider border transition-colors cursor-pointer ${
                      isOpen
                        ? 'bg-black text-white border-black'
                        : 'bg-white text-dark border-black/30 hover:bg-black hover:text-white hover:border-black'
                    }`}
                  >
                    {isOpen ? 'Editing Order ▲' : `Order 1st–${formatOrdinal(items.length)} ▼`}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {activeCategory && renderFullOrderEditor()}
      </div>
    );
  }

  return (
    <div className="bg-white border-2 border-black p-5 sm:p-6 space-y-5 font-mono text-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/10 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-[10px] uppercase tracking-[0.28em] text-dark/50">
              // COMPLETE CATEGORY SEQUENCE MANAGER
            </span>
            {statusBadge}
          </div>
          <h2 className="font-syne font-black text-xl sm:text-2xl uppercase text-dark !mb-0">
            Order Every Product by Category (1st, 2nd, 3rd…)
          </h2>
          <p className="text-[11px] text-dark/60 mt-1">
            Choose a category below to arrange the full display sequence from 1st to last across both the Home carousels and Collection archive.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            disabled={syncingAllCloud}
            onClick={() => void handleSyncAllCloud()}
            className="bg-emerald-700 text-white border border-emerald-800 px-3.5 py-2 uppercase font-bold text-[10px] tracking-wider hover:bg-emerald-800 transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {syncingAllCloud ? 'Syncing…' : '☁ Sync All Orders & Trending'}
          </button>
          <Link
            to="/"
            className="border border-black px-3.5 py-2 uppercase font-bold text-[10px] tracking-wider hover:bg-black hover:text-white transition-colors whitespace-nowrap"
          >
            View Live Sections ↗
          </Link>
        </div>
      </div>

      {/* Category Selector Tabs */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Categories to order">
        {categories.map((cat, idx) => {
          const count = getSectionProducts(cat.id).length;
          const isSelected = activeCategory?.id === cat.id;
          const hasCustom = Boolean(sectionOrders[cat.id]?.length);
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => openCategoryEditor(cat.id)}
              className={`px-3.5 py-2.5 text-[11px] uppercase font-bold tracking-wider border transition-colors cursor-pointer flex items-center gap-2 ${
                isSelected
                  ? 'bg-black text-white border-black'
                  : 'bg-[#fafafa] text-dark border-black/20 hover:border-black hover:bg-white'
              }`}
            >
              <span>
                {String(idx + 1).padStart(2, '0')} · {cat.name} ({count})
              </span>
              {hasCustom && (
                <span
                  className={`text-[8px] px-1.5 py-0.5 font-black ${
                    isSelected ? 'bg-white text-black' : 'bg-black text-white'
                  }`}
                >
                  CUSTOM
                </span>
              )}
            </button>
          );
        })}
      </div>

      {activeCategory && renderFullOrderEditor()}
    </div>
  );
}
