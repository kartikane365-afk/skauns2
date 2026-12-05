export type CookieConsentStatus = 'unset' | 'accepted' | 'essential';

export type AnalyticsEventType =
  | 'page_view'
  | 'product_view'
  | 'add_to_cart'
  | 'checkout_reached'
  | 'order_completed';

export type VisitorDeviceType = 'mobile' | 'tablet' | 'desktop';

export interface AnalyticsEventRecord {
  id: string;
  visitorId: string;
  sessionId: string;
  eventType: AnalyticsEventType;
  path: string;
  pageLabel: string;
  productId?: string;
  productName?: string;
  ip: string;
  city: string;
  region: string;
  country: string;
  device: VisitorDeviceType;
  referrer: string;
  createdAt: string;
}

export interface VisitorSessionSummary {
  sessionId: string;
  visitorId: string;
  ip: string;
  city: string;
  region: string;
  country: string;
  device: VisitorDeviceType;
  referrer: string;
  startedAt: string;
  lastSeenAt: string;
  pagesViewed: string[];
  productsViewed: string[];
  addedToBag: boolean;
  reachedCheckout: boolean;
  completedOrder: boolean;
  eventCount: number;
}

export interface FunnelStep {
  key: 'visits' | 'product_views' | 'add_to_cart' | 'checkout' | 'orders';
  label: string;
  count: number;
  conversionFromStart: number;
}

export interface RankedMetric {
  label: string;
  count: number;
}

export interface AnalyticsDashboardSummary {
  totalSessions: number;
  uniqueVisitors: number;
  totalPageViews: number;
  productViewSessions: number;
  addToCartSessions: number;
  checkoutSessions: number;
  completedOrderSessions: number;
  checkoutConversionRate: number;
  funnel: FunnelStep[];
  topProducts: RankedMetric[];
  topLocations: RankedMetric[];
  topReferrers: RankedMetric[];
  deviceBreakdown: Record<VisitorDeviceType, number>;
  sessions: VisitorSessionSummary[];
}

export const COOKIE_CONSENT_STORAGE_KEY = 'skauns_cookie_consent_v1';
export const VISITOR_ID_STORAGE_KEY = 'skauns_visitor_id_v1';
export const SESSION_ID_STORAGE_KEY = 'skauns_session_id_v1';
export const LOCAL_ANALYTICS_STORAGE_KEY = 'skauns_analytics_events_v1';

const VALID_EVENT_TYPES: ReadonlySet<AnalyticsEventType> = new Set([
  'page_view',
  'product_view',
  'add_to_cart',
  'checkout_reached',
  'order_completed',
]);

const VALID_DEVICES: ReadonlySet<VisitorDeviceType> = new Set([
  'mobile',
  'tablet',
  'desktop',
]);

/**
 * Parses stored cookie consent string safely.
 */
export function parseCookieConsent(raw: string | null | undefined): CookieConsentStatus {
  if (!raw) return 'unset';
  const trimmed = raw.trim();
  if (trimmed === 'accepted' || trimmed === 'essential') {
    return trimmed;
  }
  try {
    const parsed = JSON.parse(trimmed) as { status?: unknown };
    if (parsed && (parsed.status === 'accepted' || parsed.status === 'essential')) {
      return parsed.status;
    }
  } catch {
    // ignore malformed values
  }
  return 'unset';
}

/**
 * Analytics tracking only activates when the visitor has explicitly accepted cookies.
 */
export function shouldTrackAnalytics(consent: CookieConsentStatus, pathname: string): boolean {
  if (consent !== 'accepted') return false;
  const cleanPath = (pathname || '').trim().toLowerCase();
  // Never track internal admin operations as customer storefront traffic
  if (cleanPath === '/admin' || cleanPath.startsWith('/admin/')) {
    return false;
  }
  return true;
}

/**
 * Strips control characters, trims, and bounds string lengths to match Firestore rules.
 */
export function sanitizeAnalyticsText(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLen);
}

/**
 * Normalizes a route path so only safe relative paths are stored.
 */
export function sanitizeAnalyticsPath(rawPath: unknown): string {
  const cleaned = sanitizeAnalyticsText(rawPath, 240, '/');
  if (!cleaned.startsWith('/')) {
    return `/${cleaned}`.slice(0, 240);
  }
  return cleaned;
}

/**
 * Extracts a clean referrer host/source label (e.g., "Instagram", "Direct", "google.com").
 */
export function normalizeReferrer(rawReferrer: unknown, currentOrigin?: string): string {
  const raw = sanitizeAnalyticsText(rawReferrer, 300, '');
  if (!raw) return 'Direct';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'Direct';
    }
    if (currentOrigin && parsed.origin === currentOrigin) {
      return 'Direct';
    }
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    if (host.includes('instagram.com') || host === 'l.instagram.com') return 'Instagram';
    if (host.includes('facebook.com') || host === 'l.facebook.com') return 'Facebook';
    if (host.includes('google.')) return 'Google';
    if (host.includes('youtube.com') || host === 'youtu.be') return 'YouTube';
    if (host.includes('whatsapp.com')) return 'WhatsApp';
    if (host.includes('t.co') || host.includes('x.com') || host.includes('twitter.com')) return 'X / Twitter';
    return host.slice(0, 120) || 'Direct';
  } catch {
    return 'Direct';
  }
}

/**
 * Classifies viewport width / userAgent into mobile, tablet, or desktop.
 */
export function detectDeviceType(viewportWidth: number, userAgent = ''): VisitorDeviceType {
  const ua = userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(ua)) return 'tablet';
  if (/mobi|android|iphone|ipod/.test(ua) || (viewportWidth > 0 && viewportWidth < 768)) {
    return 'mobile';
  }
  if (viewportWidth >= 768 && viewportWidth < 1024) {
    return 'tablet';
  }
  return 'desktop';
}

/**
 * Produces a clean human-readable label for a storefront route.
 */
export function describeRouteLabel(pathname: string, search = '', productName?: string): string {
  const clean = pathname.split('?')[0] || '/';
  if (clean === '/') return 'Home Landing';
  if (clean === '/trending') return 'Trending Page';
  if (clean === '/collection') {
    const params = new URLSearchParams(search);
    const cat = params.get('category');
    return cat ? `Collection: ${sanitizeAnalyticsText(cat, 60)}` : 'Full Collection';
  }
  if (clean.startsWith('/product/')) {
    return productName
      ? `Product: ${sanitizeAnalyticsText(productName, 100)}`
      : `Product: ${sanitizeAnalyticsText(clean.replace('/product/', ''), 80)}`;
  }
  if (clean === '/cart') return 'Shopping Bag';
  if (clean === '/checkout') return 'Checkout / Payment';
  if (clean === '/about') return 'Manifesto';
  if (clean === '/contact') return 'Comms Direct';
  if (clean === '/login' || clean === '/register' || clean === '/account') return 'Member Account';
  if (clean === '/privacy') return 'Privacy Policy';
  if (clean === '/terms') return 'Terms of Service';
  return sanitizeAnalyticsText(clean, 100, 'Storefront');
}

/**
 * Masks an IPv4 or IPv6 address for optional screen-share privacy in Admin.
 */
export function maskIpAddress(ip: string): string {
  const clean = (ip || '').trim();
  if (!clean || clean === 'Unavailable' || clean === 'Local Preview') return clean || 'Unavailable';
  if (clean.includes('.')) {
    const parts = clean.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.xxx.xxx`;
    }
  }
  if (clean.includes(':')) {
    const parts = clean.split(':');
    return `${parts.slice(0, 3).join(':')}:****`;
  }
  return 'Hidden';
}

/**
 * Builds a strictly schema-validated analytics event document matching `firestore.rules`.
 */
export function buildAnalyticsEventPayload(input: {
  id: string;
  visitorId: string;
  sessionId: string;
  eventType: AnalyticsEventType;
  path: string;
  pageLabel: string;
  productId?: string;
  productName?: string;
  ip?: string;
  city?: string;
  region?: string;
  country?: string;
  device?: VisitorDeviceType;
  referrer?: string;
  createdAt?: string;
}): AnalyticsEventRecord {
  const safeId = sanitizeAnalyticsText(input.id, 80, `evt_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '');
  const safeVisitorId = sanitizeAnalyticsText(input.visitorId, 64, 'vis_anon').replace(/[^a-zA-Z0-9_-]/g, '');
  const safeSessionId = sanitizeAnalyticsText(input.sessionId, 64, 'ses_anon').replace(/[^a-zA-Z0-9_-]/g, '');
  const safeEventType: AnalyticsEventType = VALID_EVENT_TYPES.has(input.eventType)
    ? input.eventType
    : 'page_view';
  const safeDevice: VisitorDeviceType =
    input.device && VALID_DEVICES.has(input.device) ? input.device : 'desktop';

  const iso =
    typeof input.createdAt === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(input.createdAt)
      ? input.createdAt.slice(0, 40)
      : new Date().toISOString();

  const record: AnalyticsEventRecord = {
    id: safeId || `evt_${Date.now()}`,
    visitorId: safeVisitorId || 'vis_anon',
    sessionId: safeSessionId || 'ses_anon',
    eventType: safeEventType,
    path: sanitizeAnalyticsPath(input.path),
    pageLabel: sanitizeAnalyticsText(input.pageLabel, 160, 'Storefront'),
    ip: sanitizeAnalyticsText(input.ip, 64, 'Unavailable'),
    city: sanitizeAnalyticsText(input.city, 80, 'Unknown'),
    region: sanitizeAnalyticsText(input.region, 80, ''),
    country: sanitizeAnalyticsText(input.country, 80, 'Unknown'),
    device: safeDevice,
    referrer: sanitizeAnalyticsText(input.referrer, 200, 'Direct'),
    createdAt: iso,
  };

  const cleanProdId = sanitizeAnalyticsText(input.productId, 120, '');
  if (cleanProdId) {
    record.productId = cleanProdId;
  }
  const cleanProdName = sanitizeAnalyticsText(input.productName, 160, '');
  if (cleanProdName) {
    record.productName = cleanProdName;
  }

  return record;
}

/**
 * Filters events by time range in hours (null = all time).
 */
export function filterEventsByRange(
  events: ReadonlyArray<AnalyticsEventRecord>,
  rangeHours: number | null,
  nowMs: number = Date.now()
): AnalyticsEventRecord[] {
  if (rangeHours === null || rangeHours <= 0) {
    return [...events];
  }
  const cutoff = nowMs - rangeHours * 60 * 60 * 1000;
  return events.filter((evt) => {
    const ts = Date.parse(evt.createdAt);
    return Number.isFinite(ts) && ts >= cutoff;
  });
}

/**
 * Aggregates raw analytics events into sessions, funnel metrics, top products, and top locations.
 */
export function aggregateAnalyticsSummary(
  events: ReadonlyArray<AnalyticsEventRecord>
): AnalyticsDashboardSummary {
  const sortedAsc = [...events].sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const sessionMap = new Map<string, VisitorSessionSummary>();
  const uniqueVisitors = new Set<string>();
  const productCounts = new Map<string, number>();
  let totalPageViews = 0;

  for (const evt of sortedAsc) {
    uniqueVisitors.add(evt.visitorId);
    if (evt.eventType === 'page_view' || evt.eventType === 'product_view' || evt.eventType === 'checkout_reached') {
      totalPageViews += 1;
    }

    let session = sessionMap.get(evt.sessionId);
    if (!session) {
      session = {
        sessionId: evt.sessionId,
        visitorId: evt.visitorId,
        ip: evt.ip || 'Unavailable',
        city: evt.city || 'Unknown',
        region: evt.region || '',
        country: evt.country || 'Unknown',
        device: evt.device || 'desktop',
        referrer: evt.referrer || 'Direct',
        startedAt: evt.createdAt,
        lastSeenAt: evt.createdAt,
        pagesViewed: [],
        productsViewed: [],
        addedToBag: false,
        reachedCheckout: false,
        completedOrder: false,
        eventCount: 0,
      };
      sessionMap.set(evt.sessionId, session);
    }

    // Upgrade IP/geo if a later event in the same session resolved it after initial page load
    if ((session.ip === 'Unavailable' || session.ip === 'Resolving…') && evt.ip && evt.ip !== 'Unavailable') {
      session.ip = evt.ip;
    }
    if (session.city === 'Unknown' && evt.city && evt.city !== 'Unknown') {
      session.city = evt.city;
      session.region = evt.region || session.region;
      session.country = evt.country || session.country;
    }

    session.lastSeenAt = evt.createdAt;
    session.eventCount += 1;

    if (evt.pageLabel && session.pagesViewed[session.pagesViewed.length - 1] !== evt.pageLabel) {
      session.pagesViewed.push(evt.pageLabel);
    }

    if (evt.eventType === 'product_view') {
      const label = evt.productName || evt.productId || evt.pageLabel;
      if (label && !session.productsViewed.includes(label)) {
        session.productsViewed.push(label);
      }
      if (label) {
        productCounts.set(label, (productCounts.get(label) || 0) + 1);
      }
    }

    if (evt.eventType === 'add_to_cart') {
      session.addedToBag = true;
      const label = evt.productName || evt.productId;
      if (label && !session.productsViewed.includes(label)) {
        session.productsViewed.push(label);
      }
    }

    if (evt.eventType === 'checkout_reached' || evt.path.startsWith('/checkout')) {
      session.reachedCheckout = true;
    }

    if (evt.eventType === 'order_completed') {
      session.reachedCheckout = true;
      session.completedOrder = true;
    }
  }

  const sessions = Array.from(sessionMap.values()).sort((a, b) =>
    b.lastSeenAt.localeCompare(a.lastSeenAt)
  );

  const totalSessions = sessions.length;
  let productViewSessions = 0;
  let addToCartSessions = 0;
  let checkoutSessions = 0;
  let completedOrderSessions = 0;

  const locationCounts = new Map<string, number>();
  const referrerCounts = new Map<string, number>();
  const deviceBreakdown: Record<VisitorDeviceType, number> = {
    mobile: 0,
    tablet: 0,
    desktop: 0,
  };

  for (const s of sessions) {
    if (s.productsViewed.length > 0) productViewSessions += 1;
    if (s.addedToBag) addToCartSessions += 1;
    if (s.reachedCheckout) checkoutSessions += 1;
    if (s.completedOrder) completedOrderSessions += 1;

    deviceBreakdown[s.device] = (deviceBreakdown[s.device] || 0) + 1;

    const locParts = [s.city, s.country].filter((part) => part && part !== 'Unknown');
    const locLabel = locParts.length > 0 ? locParts.join(', ') : 'Unknown Location';
    locationCounts.set(locLabel, (locationCounts.get(locLabel) || 0) + 1);

    const refLabel = s.referrer || 'Direct';
    referrerCounts.set(refLabel, (referrerCounts.get(refLabel) || 0) + 1);
  }

  const pct = (n: number) => (totalSessions > 0 ? Math.round((n / totalSessions) * 100) : 0);

  const sortRanked = (map: Map<string, number>, max = 8): RankedMetric[] =>
    Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .slice(0, max);

  return {
    totalSessions,
    uniqueVisitors: uniqueVisitors.size,
    totalPageViews,
    productViewSessions,
    addToCartSessions,
    checkoutSessions,
    completedOrderSessions,
    checkoutConversionRate: pct(checkoutSessions),
    funnel: [
      { key: 'visits', label: 'Opened Website', count: totalSessions, conversionFromStart: totalSessions > 0 ? 100 : 0 },
      { key: 'product_views', label: 'Viewed Product', count: productViewSessions, conversionFromStart: pct(productViewSessions) },
      { key: 'add_to_cart', label: 'Added to Bag', count: addToCartSessions, conversionFromStart: pct(addToCartSessions) },
      { key: 'checkout', label: 'Reached Payment Page', count: checkoutSessions, conversionFromStart: pct(checkoutSessions) },
      { key: 'orders', label: 'Completed Order', count: completedOrderSessions, conversionFromStart: pct(completedOrderSessions) },
    ],
    topProducts: sortRanked(productCounts, 8),
    topLocations: sortRanked(locationCounts, 8),
    topReferrers: sortRanked(referrerCounts, 6),
    deviceBreakdown,
    sessions,
  };
}
