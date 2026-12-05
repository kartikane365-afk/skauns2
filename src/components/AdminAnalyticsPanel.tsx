import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CreditCard,
  Eye,
  EyeOff,
  Globe,
  Monitor,
  RefreshCw,
  ShoppingBag,
  Smartphone,
  Tablet,
  Trash2,
  Users,
} from 'lucide-react';
import {
  clearAdminAnalyticsEvents,
  fetchAdminAnalyticsEvents,
} from '../services/visitorAnalytics';
import {
  aggregateAnalyticsSummary,
  filterEventsByRange,
  maskIpAddress,
  type AnalyticsEventRecord,
} from '../utils/analyticsHelper';
import type { ConfirmDialogRequest } from './AdminConfirmDialog';

interface AdminAnalyticsPanelProps {
  onToast: (msg: string) => void;
  onRequestConfirm: (req: ConfirmDialogRequest) => void;
}

type RangeKey = 'all' | '24h' | '7d' | '30d';

const RANGE_HOURS: Record<RangeKey, number | null> = {
  all: null,
  '24h': 24,
  '7d': 24 * 7,
  '30d': 24 * 30,
};

const ANALYTICS_RULE_SNIPPET = `match /store_analytics_events/{eventId} {
  allow read, delete: if isAdmin();
  allow create: if isValidAnalyticsEvent(request.resource.data, eventId);
  allow update: if false;
}`;

function formatShortTime(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso;
  return new Date(ts).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function AdminAnalyticsPanel({ onToast, onRequestConfirm }: AdminAnalyticsPanelProps) {
  const [events, setEvents] = useState<AnalyticsEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [cloudConnected, setCloudConnected] = useState(false);
  const [cloudError, setCloudError] = useState<string | undefined>(undefined);
  const [range, setRange] = useState<RangeKey>('7d');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyCheckout, setOnlyCheckout] = useState(false);
  const [maskIps, setMaskIps] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminAnalyticsEvents();
      setEvents(res.events);
      setCloudConnected(res.cloudConnected);
      setCloudError(res.cloudError);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchAdminAnalyticsEvents()
      .then((res) => {
        if (cancelled) return;
        setEvents(res.events);
        setCloudConnected(res.cloudConnected);
        setCloudError(res.cloudError);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const rangedEvents = useMemo(
    () => filterEventsByRange(events, RANGE_HOURS[range]),
    [events, range]
  );

  const summary = useMemo(() => aggregateAnalyticsSummary(rangedEvents), [rangedEvents]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summary.sessions.filter((s) => {
      if (onlyCheckout && !s.reachedCheckout) return false;
      if (!q) return true;
      const haystack = [
        s.ip,
        s.city,
        s.region,
        s.country,
        s.referrer,
        s.device,
        ...s.pagesViewed,
        ...s.productsViewed,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [summary.sessions, searchQuery, onlyCheckout]);

  const handleCopyRuleSnippet = async () => {
    try {
      await navigator.clipboard.writeText(ANALYTICS_RULE_SNIPPET);
      onToast('Copied analytics Firestore rule snippet — full rules are in firestore.rules');
    } catch {
      onToast('See firestore.rules in your project root for the full ruleset.');
    }
  };

  const handleClearLogs = () => {
    onRequestConfirm({
      title: 'Clear Visitor Analytics Logs?',
      message:
        'This deletes stored visitor sessions from local browser cache and Cloud Firestore (up to 250 latest events). Customer orders and catalog items are unaffected.',
      confirmLabel: 'Clear Analytics',
      tone: 'danger',
      onConfirm: async () => {
        const res = await clearAdminAnalyticsEvents();
        setEvents([]);
        onToast(
          res.deletedCloud > 0
            ? `Cleared local cache and ${res.deletedCloud} cloud analytics events.`
            : 'Cleared local analytics logs.'
        );
      },
    });
  };

  return (
    <div className="space-y-6 font-mono">
      {/* Header & Controls */}
      <div className="bg-white border border-black/15 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5 mb-1">
            <h2 className="font-syne font-black text-xl uppercase tracking-tight text-black">
              Visitor Traffic, IP &amp; Payment Funnel
            </h2>
            <span
              className={`text-[9px] uppercase tracking-wider px-2 py-0.5 font-bold border ${
                cloudConnected
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-amber-50 text-amber-800 border-amber-300'
              }`}
            >
              {cloudConnected ? '● Cloud Firestore Live' : '○ Local Session Log'}
            </span>
          </div>
          <p className="text-[11px] text-dark/60">
            Admin-only view of opted-in visitors, their IP &amp; approximate location, exact products viewed, and checkout/payment arrivals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <div className="inline-flex border border-black/20 bg-[#fafafa]" role="group" aria-label="Analytics time range">
            {(
              [
                ['24h', '24H'],
                ['7d', '7D'],
                ['30d', '30D'],
                ['all', 'ALL'],
              ] as [RangeKey, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRange(key)}
                className={`px-3 py-2 font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  range === key ? 'bg-black text-white' : 'text-dark/70 hover:text-black'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setMaskIps((v) => !v)}
            className="inline-flex items-center gap-1.5 border border-black/20 px-3 py-2 bg-white hover:border-black uppercase tracking-wider font-bold text-dark cursor-pointer"
          >
            {maskIps ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{maskIps ? 'Reveal IPs' : 'Mask IPs'}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 bg-black text-white hover:bg-black/85 px-3.5 py-2 uppercase tracking-wider font-bold disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Loading…' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={handleClearLogs}
            className="inline-flex items-center gap-1.5 border border-red-300 text-red-700 hover:bg-red-600 hover:text-white px-3 py-2 uppercase tracking-wider font-bold transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Cloud Rules Notice (only if cloud read was denied or offline) */}
      {cloudError && (
        <div className="bg-amber-50 border border-amber-400 p-4 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-amber-950 leading-relaxed">
            <strong>Cloud Sync Note:</strong> {cloudError}
          </p>
          <button
            type="button"
            onClick={() => void handleCopyRuleSnippet()}
            className="bg-black text-white px-3.5 py-2 text-[10px] uppercase tracking-widest font-bold whitespace-nowrap hover:bg-black/85 cursor-pointer"
          >
            Copy Analytics Rule
          </button>
        </div>
      )}

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-white border border-black/15 p-4">
          <div className="flex items-center justify-between text-dark/45 mb-1">
            <span className="text-[10px] uppercase tracking-widest">Site Visits</span>
            <Activity className="w-4 h-4" />
          </div>
          <p className="font-syne font-black text-3xl text-black tabular-nums">{summary.totalSessions}</p>
          <p className="text-[10px] text-dark/50 mt-1">{summary.totalPageViews} total page views</p>
        </div>

        <div className="bg-white border border-black/15 p-4">
          <div className="flex items-center justify-between text-dark/45 mb-1">
            <span className="text-[10px] uppercase tracking-widest">Unique Visitors</span>
            <Users className="w-4 h-4" />
          </div>
          <p className="font-syne font-black text-3xl text-black tabular-nums">{summary.uniqueVisitors}</p>
          <p className="text-[10px] text-dark/50 mt-1">Distinct opted-in browsers</p>
        </div>

        <div className="bg-white border border-black/15 p-4">
          <div className="flex items-center justify-between text-dark/45 mb-1">
            <span className="text-[10px] uppercase tracking-widest">Viewed Products</span>
            <Eye className="w-4 h-4" />
          </div>
          <p className="font-syne font-black text-3xl text-black tabular-nums">{summary.productViewSessions}</p>
          <p className="text-[10px] text-dark/50 mt-1">Opened product details</p>
        </div>

        <div className="bg-black text-white border border-black p-4">
          <div className="flex items-center justify-between text-white/60 mb-1">
            <span className="text-[10px] uppercase tracking-widest">Payment Page</span>
            <CreditCard className="w-4 h-4" />
          </div>
          <p className="font-syne font-black text-3xl text-white tabular-nums">{summary.checkoutSessions}</p>
          <p className="text-[10px] text-emerald-300 mt-1">
            {summary.checkoutConversionRate}% of visits reached checkout
          </p>
        </div>

        <div className="bg-white border border-black/15 p-4 col-span-2 md:col-span-1">
          <div className="flex items-center justify-between text-dark/45 mb-1">
            <span className="text-[10px] uppercase tracking-widest">Orders Placed</span>
            <ShoppingBag className="w-4 h-4" />
          </div>
          <p className="font-syne font-black text-3xl text-black tabular-nums">
            {summary.completedOrderSessions}
          </p>
          <p className="text-[10px] text-dark/50 mt-1">Tracked conversions</p>
        </div>
      </div>

      {/* Conversion Funnel + Breakdown Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Funnel Bars */}
        <div className="lg:col-span-6 bg-white border border-black/15 p-5">
          <p className="text-[10px] uppercase tracking-[0.25em] text-dark/45 mb-1">
            Storefront Funnel
          </p>
          <h3 className="font-syne font-black text-lg uppercase text-black mb-5">
            Visit → Product → Bag → Payment Page
          </h3>
          <div className="space-y-3.5">
            {summary.funnel.map((step, i) => (
              <div key={step.key}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-bold text-black">
                    {String(i + 1).padStart(2, '0')}. {step.label}
                  </span>
                  <span className="tabular-nums text-dark/70">
                    <strong className="text-black">{step.count}</strong> ({step.conversionFromStart}%)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-[#f0f0ed] border border-black/10 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      step.key === 'checkout' || step.key === 'orders' ? 'bg-emerald-600' : 'bg-black'
                    }`}
                    style={{ width: `${Math.max(step.count > 0 ? 4 : 0, step.conversionFromStart)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Top Viewed Products */}
        <div className="lg:col-span-3 bg-white border border-black/15 p-5">
          <p className="text-[10px] uppercase tracking-[0.25em] text-dark/45 mb-1">Interest</p>
          <h3 className="font-syne font-black text-base uppercase text-black mb-4">
            Most Viewed Pieces
          </h3>
          {summary.topProducts.length === 0 ? (
            <p className="text-xs text-dark/45">No product views logged yet in this range.</p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {summary.topProducts.map((item, idx) => (
                <li
                  key={item.label}
                  className="flex items-center justify-between gap-2 pb-2 border-b border-black/[0.06] last:border-b-0"
                >
                  <span className="truncate text-dark/85">
                    <span className="text-dark/40 mr-1.5">#{idx + 1}</span>
                    {item.label}
                  </span>
                  <span className="font-bold text-black tabular-nums shrink-0">{item.count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Top Locations & Devices */}
        <div className="lg:col-span-3 bg-white border border-black/15 p-5 flex flex-col justify-between gap-5">
          <div>
            <p className="text-[10px] uppercase tracking-[0.25em] text-dark/45 mb-1">Geography</p>
            <h3 className="font-syne font-black text-base uppercase text-black mb-4 flex items-center gap-1.5">
              <Globe className="w-4 h-4" />
              <span>Top Locations</span>
            </h3>
            {summary.topLocations.length === 0 ? (
              <p className="text-xs text-dark/45">No visitor locations recorded yet.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {summary.topLocations.slice(0, 5).map((loc) => (
                  <li
                    key={loc.label}
                    className="flex items-center justify-between gap-2 pb-1.5 border-b border-black/[0.06] last:border-b-0"
                  >
                    <span className="truncate text-dark/85">{loc.label}</span>
                    <span className="font-bold text-black tabular-nums shrink-0">{loc.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="pt-3 border-t border-black/10">
            <p className="text-[10px] uppercase tracking-widest text-dark/45 mb-2">Devices</p>
            <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
              <div className="bg-[#f7f7f5] border border-black/10 p-2">
                <Smartphone className="w-3.5 h-3.5 mx-auto mb-1 text-black" />
                <span className="block font-bold text-black tabular-nums">{summary.deviceBreakdown.mobile}</span>
                <span className="text-dark/50">Mobile</span>
              </div>
              <div className="bg-[#f7f7f5] border border-black/10 p-2">
                <Monitor className="w-3.5 h-3.5 mx-auto mb-1 text-black" />
                <span className="block font-bold text-black tabular-nums">{summary.deviceBreakdown.desktop}</span>
                <span className="text-dark/50">Desktop</span>
              </div>
              <div className="bg-[#f7f7f5] border border-black/10 p-2">
                <Tablet className="w-3.5 h-3.5 mx-auto mb-1 text-black" />
                <span className="block font-bold text-black tabular-nums">{summary.deviceBreakdown.tablet}</span>
                <span className="text-dark/50">Tablet</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Visitor Sessions Table */}
      <div className="bg-white border border-black/15">
        <div className="p-4 sm:p-5 border-b border-black/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-syne font-black text-base uppercase text-black">
              Live Visitor Sessions ({filteredSessions.length})
            </h3>
            <p className="text-[11px] text-dark/50 mt-0.5">
              Each row groups a visitor&apos;s IP, city/country, source, and exact path through SKAUNS.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter IP, city, product, page..."
              aria-label="Filter visitor sessions"
              className="bg-[#fafafa] border border-black/20 px-3 py-2 text-xs min-w-[210px] focus:outline-none focus:border-black"
            />
            <label className="inline-flex items-center gap-2 border border-black/20 px-3 py-2 bg-[#fafafa] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyCheckout}
                onChange={(e) => setOnlyCheckout(e.target.checked)}
                className="accent-black"
              />
              <span className="text-[11px] uppercase tracking-wider font-bold text-black">
                Payment Page Only
              </span>
            </label>
          </div>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="p-10 text-center text-xs text-dark/55">
            <p className="font-bold text-black uppercase tracking-wider mb-1">
              No visitor sessions recorded yet
            </p>
            <p>
              Visits appear here automatically once shoppers accept the cookie banner and browse products or open checkout.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#f7f7f5] border-b border-black/15 text-[10px] uppercase tracking-widest text-dark/60">
                  <th className="py-3 px-4">Last Active</th>
                  <th className="py-3 px-4">IP &amp; Location</th>
                  <th className="py-3 px-4">Device / Source</th>
                  <th className="py-3 px-4">What They Saw (Journey)</th>
                  <th className="py-3 px-4 text-right">Funnel Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10">
                {filteredSessions.map((session) => {
                  const locationText = [session.city, session.region, session.country]
                    .filter((part) => part && part !== 'Unknown')
                    .join(', ');
                  const displayIp = maskIps ? maskIpAddress(session.ip) : session.ip;

                  return (
                    <tr key={session.sessionId} className="hover:bg-[#fafafa] align-top">
                      <td className="py-3.5 px-4 whitespace-nowrap text-[11px] text-dark/70 tabular-nums">
                        {formatShortTime(session.lastSeenAt)}
                        <span className="block text-[10px] text-dark/40 mt-0.5">
                          {session.eventCount} {session.eventCount === 1 ? 'hit' : 'hits'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-bold text-black block tabular-nums">{displayIp}</span>
                        <span className="text-[11px] text-dark/60 block mt-0.5">
                          {locationText || 'Location unavailable'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="uppercase text-[10px] font-bold tracking-wider px-2 py-0.5 border border-black/15 bg-[#f7f7f5] inline-block">
                          {session.device}
                        </span>
                        <span className="block text-[11px] text-dark/60 mt-1">
                          Source: {session.referrer}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 max-w-md">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {session.pagesViewed.slice(0, 8).map((page, i) => (
                            <span
                              key={`${session.sessionId}-p-${i}`}
                              className="inline-block text-[10px] bg-[#f4f4f1] border border-black/10 px-2 py-0.5 text-dark/85"
                            >
                              {i > 0 ? '→ ' : ''}
                              {page}
                            </span>
                          ))}
                          {session.pagesViewed.length > 8 && (
                            <span className="text-[10px] text-dark/45">
                              +{session.pagesViewed.length - 8} more
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {session.completedOrder ? (
                          <span className="inline-block bg-emerald-700 text-white text-[10px] uppercase tracking-wider font-bold px-2.5 py-1">
                            ✓ Order Placed
                          </span>
                        ) : session.reachedCheckout ? (
                          <span className="inline-block bg-black text-white text-[10px] uppercase tracking-wider font-bold px-2.5 py-1">
                            Payment Page
                          </span>
                        ) : session.addedToBag ? (
                          <span className="inline-block bg-amber-100 text-amber-900 border border-amber-300 text-[10px] uppercase tracking-wider font-bold px-2.5 py-1">
                            Added to Bag
                          </span>
                        ) : session.productsViewed.length > 0 ? (
                          <span className="inline-block bg-[#f4f4f1] text-dark border border-black/15 text-[10px] uppercase tracking-wider font-bold px-2.5 py-1">
                            Product View
                          </span>
                        ) : (
                          <span className="inline-block text-dark/50 text-[10px] uppercase tracking-wider px-2 py-1">
                            Browsing
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
