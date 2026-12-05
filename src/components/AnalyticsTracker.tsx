import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import {
  CONSENT_CHANGE_EVENT,
  getCookieConsent,
  trackStorefrontEvent,
} from '../services/visitorAnalytics';
import {
  describeRouteLabel,
  shouldTrackAnalytics,
  type AnalyticsEventType,
  type CookieConsentStatus,
} from '../utils/analyticsHelper';

/**
 * Invisible storefront observer that logs page views, product views, and
 * checkout/payment page arrivals strictly when the visitor has opted in via cookies.
 */
export function AnalyticsTracker() {
  const { pathname, search } = useLocation();
  const { products } = useStore();
  const productsRef = useRef(products);
  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  const [consent, setConsent] = useState<CookieConsentStatus>(() => getCookieConsent());
  const lastTrackedKeyRef = useRef<{ key: string; at: number }>({ key: '', at: 0 });

  useEffect(() => {
    const syncConsent = () => setConsent(getCookieConsent());
    window.addEventListener(CONSENT_CHANGE_EVENT, syncConsent);
    return () => window.removeEventListener(CONSENT_CHANGE_EVENT, syncConsent);
  }, []);

  useEffect(() => {
    if (!shouldTrackAnalytics(consent, pathname)) return;

    const fullPath = `${pathname}${search || ''}`;
    const now = Date.now();
    // Deduplicate identical consecutive route hits within 2 seconds (e.g. StrictMode double-invoke)
    if (lastTrackedKeyRef.current.key === fullPath && now - lastTrackedKeyRef.current.at < 2000) {
      return;
    }
    lastTrackedKeyRef.current = { key: fullPath, at: now };

    let eventType: AnalyticsEventType = 'page_view';
    let productId: string | undefined;
    let productName: string | undefined;

    if (pathname.startsWith('/product/')) {
      eventType = 'product_view';
      const slug = decodeURIComponent(pathname.replace('/product/', '').split('/')[0] || '');
      productId = slug || undefined;
      const found = productsRef.current.find((p) => p.id === slug);
      productName = found?.name || slug || undefined;
    } else if (pathname === '/checkout' || pathname.startsWith('/checkout/')) {
      eventType = 'checkout_reached';
    }

    const pageLabel = describeRouteLabel(pathname, search, productName);

    void trackStorefrontEvent({
      eventType,
      path: fullPath,
      pageLabel,
      productId,
      productName,
    });
  }, [consent, pathname, search]);

  return null;
}
