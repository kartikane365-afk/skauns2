import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateAnalyticsSummary,
  buildAnalyticsEventPayload,
  describeRouteLabel,
  detectDeviceType,
  filterEventsByRange,
  maskIpAddress,
  normalizeReferrer,
  parseCookieConsent,
  shouldTrackAnalytics,
} from './analyticsHelper';

test('parseCookieConsent and shouldTrackAnalytics enforce opt-in consent and exclude /admin', () => {
  assert.equal(parseCookieConsent(null), 'unset');
  assert.equal(parseCookieConsent('accepted'), 'accepted');
  assert.equal(parseCookieConsent('essential'), 'essential');
  assert.equal(parseCookieConsent(JSON.stringify({ status: 'accepted', updatedAt: '2026-12-05T00:00:00Z' })), 'accepted');
  assert.equal(parseCookieConsent('{invalid'), 'unset');

  assert.equal(shouldTrackAnalytics('unset', '/'), false);
  assert.equal(shouldTrackAnalytics('essential', '/checkout'), false);
  assert.equal(shouldTrackAnalytics('accepted', '/'), true);
  assert.equal(shouldTrackAnalytics('accepted', '/checkout'), true);
  assert.equal(shouldTrackAnalytics('accepted', '/admin'), false);
  assert.equal(shouldTrackAnalytics('accepted', '/admin/orders'), false);
});

test('normalizeReferrer, detectDeviceType, describeRouteLabel, and maskIpAddress sanitize and classify cleanly', () => {
  assert.equal(normalizeReferrer('', 'https://skauns.com'), 'Direct');
  assert.equal(normalizeReferrer('https://l.instagram.com/?u=https%3A%2F%2Fskauns.com', 'https://skauns.com'), 'Instagram');
  assert.equal(normalizeReferrer('https://skauns.com/collection', 'https://skauns.com'), 'Direct');
  assert.equal(normalizeReferrer('javascript:alert(1)', 'https://skauns.com'), 'Direct');

  assert.equal(detectDeviceType(390, 'Mozilla/5.0 (iPhone)'), 'mobile');
  assert.equal(detectDeviceType(820, 'Mozilla/5.0 (iPad)'), 'tablet');
  assert.equal(detectDeviceType(1440, 'Mozilla/5.0 (Macintosh)'), 'desktop');

  assert.equal(describeRouteLabel('/', ''), 'Home Landing');
  assert.equal(describeRouteLabel('/checkout', ''), 'Checkout / Payment');
  assert.equal(describeRouteLabel('/collection', '?category=Joggers'), 'Collection: Joggers');
  assert.equal(describeRouteLabel('/product/jogger-1', '', 'Cathedral Spire Jogger'), 'Product: Cathedral Spire Jogger');

  assert.equal(maskIpAddress('103.21.124.55'), '103.21.xxx.xxx');
  assert.equal(maskIpAddress('2405:201:4001:abcd::1'), '2405:201:4001:****');
  assert.equal(maskIpAddress('Unavailable'), 'Unavailable');
});

test('buildAnalyticsEventPayload enforces safe IDs, lengths, and schema bounds', () => {
  const evt = buildAnalyticsEventPayload({
    id: 'evt_123!@#',
    visitorId: 'vis_abc 99',
    sessionId: 'ses_xyz',
    eventType: 'checkout_reached',
    path: 'checkout',
    pageLabel: 'Checkout\nPayment',
    ip: '49.36.120.44',
    city: 'Faridabad',
    region: 'Haryana',
    country: 'India',
    device: 'mobile',
    referrer: 'Instagram',
    createdAt: '2026-12-05T10:30:00.000Z',
  });

  assert.equal(evt.id, 'evt_123');
  assert.equal(evt.visitorId, 'vis_abc99');
  assert.equal(evt.path, '/checkout');
  assert.equal(evt.pageLabel, 'Checkout Payment');
  assert.equal(evt.eventType, 'checkout_reached');
  assert.equal(evt.ip, '49.36.120.44');
});

test('aggregateAnalyticsSummary builds accurate funnel, sessions, top products, and top locations', () => {
  const events = [
    buildAnalyticsEventPayload({
      id: 'e1',
      visitorId: 'v1',
      sessionId: 's1',
      eventType: 'page_view',
      path: '/',
      pageLabel: 'Home Landing',
      ip: '103.10.10.1',
      city: 'Delhi',
      region: 'Delhi',
      country: 'India',
      device: 'mobile',
      referrer: 'Instagram',
      createdAt: '2026-12-05T09:00:00.000Z',
    }),
    buildAnalyticsEventPayload({
      id: 'e2',
      visitorId: 'v1',
      sessionId: 's1',
      eventType: 'product_view',
      path: '/product/distressed-faith-sons-skull-hoodie',
      pageLabel: 'Product: Faith & Sons Distressed Hoodie',
      productId: 'distressed-faith-sons-skull-hoodie',
      productName: 'Faith & Sons Distressed Hoodie',
      ip: '103.10.10.1',
      city: 'Delhi',
      region: 'Delhi',
      country: 'India',
      device: 'mobile',
      referrer: 'Instagram',
      createdAt: '2026-12-05T09:01:00.000Z',
    }),
    buildAnalyticsEventPayload({
      id: 'e3',
      visitorId: 'v1',
      sessionId: 's1',
      eventType: 'add_to_cart',
      path: '/product/distressed-faith-sons-skull-hoodie',
      pageLabel: 'Added to Bag',
      productId: 'distressed-faith-sons-skull-hoodie',
      productName: 'Faith & Sons Distressed Hoodie',
      ip: '103.10.10.1',
      city: 'Delhi',
      region: 'Delhi',
      country: 'India',
      device: 'mobile',
      referrer: 'Instagram',
      createdAt: '2026-12-05T09:01:30.000Z',
    }),
    buildAnalyticsEventPayload({
      id: 'e4',
      visitorId: 'v1',
      sessionId: 's1',
      eventType: 'checkout_reached',
      path: '/checkout',
      pageLabel: 'Checkout / Payment',
      ip: '103.10.10.1',
      city: 'Delhi',
      region: 'Delhi',
      country: 'India',
      device: 'mobile',
      referrer: 'Instagram',
      createdAt: '2026-12-05T09:02:00.000Z',
    }),
    buildAnalyticsEventPayload({
      id: 'e5',
      visitorId: 'v2',
      sessionId: 's2',
      eventType: 'page_view',
      path: '/',
      pageLabel: 'Home Landing',
      ip: '49.36.20.2',
      city: 'Mumbai',
      region: 'Maharashtra',
      country: 'India',
      device: 'desktop',
      referrer: 'Direct',
      createdAt: '2026-12-05T10:00:00.000Z',
    }),
  ];

  const summary = aggregateAnalyticsSummary(events);
  assert.equal(summary.totalSessions, 2);
  assert.equal(summary.uniqueVisitors, 2);
  assert.equal(summary.productViewSessions, 1);
  assert.equal(summary.addToCartSessions, 1);
  assert.equal(summary.checkoutSessions, 1);
  assert.equal(summary.completedOrderSessions, 0);
  assert.equal(summary.checkoutConversionRate, 50);
  assert.equal(summary.topProducts[0]?.label, 'Faith & Sons Distressed Hoodie');
  assert.equal(summary.sessions[0]?.sessionId, 's2'); // most recent first
  assert.equal(summary.sessions[1]?.reachedCheckout, true);
  assert.deepEqual(summary.deviceBreakdown, { mobile: 1, tablet: 0, desktop: 1 });

  const last30Min = filterEventsByRange(events, 0.5, Date.parse('2026-12-05T10:15:00.000Z'));
  assert.equal(last30Min.length, 1);
  assert.equal(last30Min[0]?.id, 'e5');
});
