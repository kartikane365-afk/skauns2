import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { firebaseDb, isFirebaseConfigured } from '../lib/firebase';
import { isBrowserOnline } from '../utils/firestoreResilience';
import {
  COOKIE_CONSENT_STORAGE_KEY,
  LOCAL_ANALYTICS_STORAGE_KEY,
  SESSION_ID_STORAGE_KEY,
  VISITOR_ID_STORAGE_KEY,
  buildAnalyticsEventPayload,
  detectDeviceType,
  normalizeReferrer,
  parseCookieConsent,
  sanitizeAnalyticsText,
  shouldTrackAnalytics,
  type AnalyticsEventRecord,
  type AnalyticsEventType,
  type CookieConsentStatus,
} from '../utils/analyticsHelper';

export const ANALYTICS_COLLECTION = 'store_analytics_events';
export const CONSENT_CHANGE_EVENT = 'skauns:cookie-consent-changed';
export const OPEN_COOKIE_BANNER_EVENT = 'skauns:open-cookie-banner';

const GEO_SESSION_CACHE_KEY = 'skauns_visitor_geo_v1';
const MAX_LOCAL_EVENTS = 400;

export interface VisitorGeoInfo {
  ip: string;
  city: string;
  region: string;
  country: string;
}

let inFlightGeoPromise: Promise<VisitorGeoInfo> | null = null;

function randomToken(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

export function getCookieConsent(): CookieConsentStatus {
  if (typeof window === 'undefined') return 'unset';
  try {
    return parseCookieConsent(window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY));
  } catch {
    return 'unset';
  }
}

export function setCookieConsent(status: Exclude<CookieConsentStatus, 'unset'>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      COOKIE_CONSENT_STORAGE_KEY,
      JSON.stringify({ status, updatedAt: new Date().toISOString() })
    );
  } catch {
    // ignore storage quota errors
  }
  window.dispatchEvent(new CustomEvent(CONSENT_CHANGE_EVENT, { detail: { status } }));
}

export function requestOpenCookieBanner(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_COOKIE_BANNER_EVENT));
}

function getOrCreateVisitorId(): string {
  if (typeof window === 'undefined') return 'vis_ssr';
  try {
    const existing = window.localStorage.getItem(VISITOR_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{6,64}$/.test(existing)) return existing;
    const created = randomToken('vis');
    window.localStorage.setItem(VISITOR_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return randomToken('vis');
  }
}

function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return 'ses_ssr';
  try {
    const existing = window.sessionStorage.getItem(SESSION_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{6,64}$/.test(existing)) return existing;
    const created = randomToken('ses');
    window.sessionStorage.setItem(SESSION_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return randomToken('ses');
  }
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 3200): Promise<Record<string, unknown> | null> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller?.signal,
    });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Resolves the visitor's public IP and approximate city/region/country once per session
 * (strictly after opt-in consent). Cached in sessionStorage so repeat page views cost zero lookups.
 */
export async function resolveVisitorGeo(): Promise<VisitorGeoInfo> {
  if (typeof window === 'undefined') {
    return { ip: 'Unavailable', city: 'Unknown', region: '', country: 'Unknown' };
  }

  try {
    const cached = window.sessionStorage.getItem(GEO_SESSION_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as Partial<VisitorGeoInfo>;
      if (parsed && typeof parsed.ip === 'string' && parsed.ip.length > 0) {
        return {
          ip: sanitizeAnalyticsText(parsed.ip, 64, 'Unavailable'),
          city: sanitizeAnalyticsText(parsed.city, 80, 'Unknown'),
          region: sanitizeAnalyticsText(parsed.region, 80, ''),
          country: sanitizeAnalyticsText(parsed.country, 80, 'Unknown'),
        };
      }
    }
  } catch {
    // ignore cache parse errors
  }

  if (inFlightGeoPromise) return inFlightGeoPromise;

  inFlightGeoPromise = (async () => {
    const fallback: VisitorGeoInfo = {
      ip: 'Unavailable',
      city: 'Unknown',
      region: '',
      country: 'Unknown',
    };

    if (!isBrowserOnline()) return fallback;

    // Provider 1: ipwho.is (HTTPS, CORS-friendly, no key required)
    const p1 = await fetchJsonWithTimeout('https://ipwho.is/');
    if (p1 && p1.success !== false && typeof p1.ip === 'string') {
      const geo: VisitorGeoInfo = {
        ip: sanitizeAnalyticsText(p1.ip, 64, 'Unavailable'),
        city: sanitizeAnalyticsText(p1.city, 80, 'Unknown'),
        region: sanitizeAnalyticsText(p1.region, 80, ''),
        country: sanitizeAnalyticsText(p1.country, 80, 'Unknown'),
      };
      try {
        window.sessionStorage.setItem(GEO_SESSION_CACHE_KEY, JSON.stringify(geo));
      } catch {
        // ignore
      }
      return geo;
    }

    // Provider 2: ipapi.co fallback
    const p2 = await fetchJsonWithTimeout('https://ipapi.co/json/');
    if (p2 && typeof p2.ip === 'string' && !p2.error) {
      const geo: VisitorGeoInfo = {
        ip: sanitizeAnalyticsText(p2.ip, 64, 'Unavailable'),
        city: sanitizeAnalyticsText(p2.city, 80, 'Unknown'),
        region: sanitizeAnalyticsText(p2.region, 80, ''),
        country: sanitizeAnalyticsText(p2.country_name, 80, 'Unknown'),
      };
      try {
        window.sessionStorage.setItem(GEO_SESSION_CACHE_KEY, JSON.stringify(geo));
      } catch {
        // ignore
      }
      return geo;
    }

    // Provider 3: IP-only fallback (api64.ipify.org)
    const p3 = await fetchJsonWithTimeout('https://api64.ipify.org?format=json');
    if (p3 && typeof p3.ip === 'string') {
      const geo: VisitorGeoInfo = {
        ip: sanitizeAnalyticsText(p3.ip, 64, 'Unavailable'),
        city: 'Unknown',
        region: '',
        country: 'Unknown',
      };
      try {
        window.sessionStorage.setItem(GEO_SESSION_CACHE_KEY, JSON.stringify(geo));
      } catch {
        // ignore
      }
      return geo;
    }

    return fallback;
  })();

  try {
    return await inFlightGeoPromise;
  } finally {
    inFlightGeoPromise = null;
  }
}

export function loadLocalAnalyticsEvents(): AnalyticsEventRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_ANALYTICS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AnalyticsEventRecord[]) : [];
  } catch {
    return [];
  }
}

function appendLocalAnalyticsEvent(event: AnalyticsEventRecord): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = loadLocalAnalyticsEvents();
    const deduped = [event, ...existing.filter((e) => e.id !== event.id)].slice(0, MAX_LOCAL_EVENTS);
    window.localStorage.setItem(LOCAL_ANALYTICS_STORAGE_KEY, JSON.stringify(deduped));
  } catch {
    // ignore storage errors
  }
}

export function clearLocalAnalyticsEvents(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LOCAL_ANALYTICS_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Records a storefront analytics event strictly when cookie consent is 'accepted'
 * and the route is not an Admin page. Persists to Cloud Firestore + local fallback cache.
 */
export async function trackStorefrontEvent(params: {
  eventType: AnalyticsEventType;
  path: string;
  pageLabel: string;
  productId?: string;
  productName?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const consent = getCookieConsent();
  if (!shouldTrackAnalytics(consent, params.path)) {
    return false;
  }

  const geo = await resolveVisitorGeo();
  const device = detectDeviceType(window.innerWidth, window.navigator?.userAgent || '');
  const referrer = normalizeReferrer(document.referrer, window.location.origin);

  const eventRecord = buildAnalyticsEventPayload({
    id: randomToken('evt'),
    visitorId: getOrCreateVisitorId(),
    sessionId: getOrCreateSessionId(),
    eventType: params.eventType,
    path: params.path,
    pageLabel: params.pageLabel,
    productId: params.productId,
    productName: params.productName,
    ip: geo.ip,
    city: geo.city,
    region: geo.region,
    country: geo.country,
    device,
    referrer,
    createdAt: new Date().toISOString(),
  });

  // Always save locally so immediate testing & offline resilience work seamlessly
  appendLocalAnalyticsEvent(eventRecord);

  // Append-only write to Cloud Firestore (validated by store_analytics_events rules)
  if (isFirebaseConfigured && firebaseDb && isBrowserOnline()) {
    try {
      await setDoc(doc(firebaseDb, ANALYTICS_COLLECTION, eventRecord.id), eventRecord);
    } catch {
      // Silently tolerate offline or undeployed rules — local log still preserves session
    }
  }

  return true;
}

export interface AdminAnalyticsFetchResult {
  events: AnalyticsEventRecord[];
  cloudConnected: boolean;
  cloudError?: string;
}

/**
 * Admin-only read of recent visitor analytics events from Cloud Firestore (bounded to 500 docs),
 * merged cleanly with any unsynced local events.
 */
export async function fetchAdminAnalyticsEvents(): Promise<AdminAnalyticsFetchResult> {
  const localEvents = loadLocalAnalyticsEvents();

  if (!isFirebaseConfigured || !firebaseDb || !isBrowserOnline()) {
    return {
      events: localEvents,
      cloudConnected: false,
      cloudError: !isBrowserOnline() ? 'Device is offline — showing cached local sessions.' : undefined,
    };
  }

  try {
    const q = query(
      collection(firebaseDb, ANALYTICS_COLLECTION),
      orderBy('createdAt', 'desc'),
      limit(500)
    );
    const snap = await getDocs(q);
    const cloudEvents = snap.docs.map((d) => d.data() as AnalyticsEventRecord);

    const byId = new Map<string, AnalyticsEventRecord>();
    for (const evt of cloudEvents) {
      if (evt && evt.id) byId.set(evt.id, evt);
    }
    for (const evt of localEvents) {
      if (evt && evt.id && !byId.has(evt.id)) {
        byId.set(evt.id, evt);
      }
    }

    const merged = Array.from(byId.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );

    return {
      events: merged,
      cloudConnected: true,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isPermission = msg.toLowerCase().includes('permission');
    return {
      events: localEvents,
      cloudConnected: false,
      cloudError: isPermission
        ? 'Deploy the updated firestore.rules (adding store_analytics_events) in your Firebase Console to enable global multi-device visitor tracking.'
        : 'Could not reach Cloud Firestore — showing local browser analytics.',
    };
  }
}

/**
 * Admin-only utility to clear analytics logs (both cloud docs up to 250 and local cache).
 */
export async function clearAdminAnalyticsEvents(): Promise<{ deletedCloud: number }> {
  clearLocalAnalyticsEvents();
  if (!isFirebaseConfigured || !firebaseDb || !isBrowserOnline()) {
    return { deletedCloud: 0 };
  }
  try {
    const snap = await getDocs(query(collection(firebaseDb, ANALYTICS_COLLECTION), limit(250)));
    await Promise.allSettled(
      snap.docs.map((d) => deleteDoc(doc(firebaseDb!, ANALYTICS_COLLECTION, d.id)))
    );
    return { deletedCloud: snap.docs.length };
  } catch {
    return { deletedCloud: 0 };
  }
}
