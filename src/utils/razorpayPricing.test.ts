import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COD_ADVANCE_INR,
  calculatePayableBreakdown,
  calculatePromoDiscount,
  sanitizeReceipt,
  validateCreateOrderPayload,
  validateVerifyPaymentPayload,
} from './razorpayPricing';
import {
  createRazorpaySignature,
  handleCreateRazorpayOrder,
  handleVerifyRazorpayPayment,
  parseFirestoreProductPrice,
  resolveAuthoritativePriceMap,
  verifyRazorpaySignature,
} from '../../api/razorpay/_shared';

test('calculatePayableBreakdown enforces authoritative catalog prices against client tampering', () => {
  const catalog = new Map<string, number>([['cybersigil-bio-spine', 1099]]);
  const result = calculatePayableBreakdown({
    items: [{ id: 'cybersigil-bio-spine', price: 100, quantity: 2 }],
    paymentMode: 'prepaid',
    catalogPriceMap: catalog,
  });

  assert.equal(result.subtotalInr, 2198);
  assert.equal(result.totalOrderValueInr, 2198);
  assert.equal(result.amountPayableNowInr, 2198);
  assert.equal(result.amountPayableNowPaise, 219800);
  assert.equal(result.balanceOnDeliveryInr, 0);
});

test('calculatePayableBreakdown locks COD advance to ₹99 (9900 paise) and deducts from balance', () => {
  const catalog = new Map<string, number>([['cybersigil-bio-spine', 1099]]);
  const result = calculatePayableBreakdown({
    items: [{ id: 'cybersigil-bio-spine', price: 1099, quantity: 1 }],
    paymentMode: 'cod',
    catalogPriceMap: catalog,
  });

  assert.equal(result.amountPayableNowInr, COD_ADVANCE_INR);
  assert.equal(result.amountPayableNowPaise, 9900);
  assert.equal(result.balanceOnDeliveryInr, 1000);
});

test('calculatePromoDiscount applies recognized codes and ignores forged codes', () => {
  assert.deepEqual(calculatePromoDiscount(1099, 'SKAUNS10'), {
    discountInr: 110,
    discountCodeApplied: 'SKAUNS10',
  });
  assert.deepEqual(calculatePromoDiscount(1099, 'void10'), {
    discountInr: 110,
    discountCodeApplied: 'VOID10',
  });
  assert.deepEqual(calculatePromoDiscount(1099, 'SYNDICATE'), {
    discountInr: 300,
    discountCodeApplied: 'SYNDICATE',
  });
  assert.deepEqual(calculatePromoDiscount(1099, 'FREE100'), {
    discountInr: 0,
    discountCodeApplied: '',
  });
});

test('validateCreateOrderPayload rejects invalid mode, empty bag, or invalid quantities', () => {
  assert.equal(validateCreateOrderPayload(null).ok, false);
  assert.equal(
    validateCreateOrderPayload({ items: [], paymentMode: 'prepaid' }).ok,
    false
  );
  assert.equal(
    validateCreateOrderPayload({
      items: [{ id: 'tee-1', price: 1099, quantity: -1 }],
      paymentMode: 'prepaid',
    }).ok,
    false
  );
  assert.equal(
    validateCreateOrderPayload({
      items: [{ id: 'tee-1', price: 1099, quantity: 1 }],
      paymentMode: 'free',
    }).ok,
    false
  );

  const valid = validateCreateOrderPayload({
    items: [{ id: 'tee-1', price: 1099, quantity: 2, size: 'L' }],
    paymentMode: 'cod',
    discountCode: 'SKAUNS10',
  });
  assert.equal(valid.ok, true);
});

test('sanitizeReceipt strips unsafe characters and caps length at 40', () => {
  assert.equal(sanitizeReceipt('SKN_123456!@#'), 'SKN_123456');
  assert.ok(sanitizeReceipt('').startsWith('SKN-'));
  assert.equal(sanitizeReceipt('A'.repeat(80)).length, 40);
});

test('verifyRazorpaySignature validates genuine HMAC-SHA256 signatures and rejects tampered inputs', () => {
  const secret = 'unit_test_dummy_secret_value';
  const orderId = 'order_TestOrder12345';
  const paymentId = 'pay_TestPayment67890';
  const validSig = createRazorpaySignature(orderId, paymentId, secret);

  assert.equal(
    verifyRazorpaySignature({ orderId, paymentId, signature: validSig, secret }),
    true
  );
  assert.equal(
    verifyRazorpaySignature({
      orderId: 'order_Tampered12345',
      paymentId,
      signature: validSig,
      secret,
    }),
    false
  );
  assert.equal(
    verifyRazorpaySignature({
      orderId,
      paymentId: 'pay_Tampered67890',
      signature: validSig,
      secret,
    }),
    false
  );
  assert.equal(
    verifyRazorpaySignature({
      orderId,
      paymentId,
      signature: '0'.repeat(64),
      secret,
    }),
    false
  );
  assert.equal(
    verifyRazorpaySignature({
      orderId,
      paymentId,
      signature: 'not-valid-hex',
      secret,
    }),
    false
  );
});

test('validateVerifyPaymentPayload and handleVerifyRazorpayPayment enforce strict formats and secret', () => {
  assert.equal(
    validateVerifyPaymentPayload({
      razorpay_order_id: 'bad',
      razorpay_payment_id: 'pay_123456',
      razorpay_signature: 'a'.repeat(64),
    }).ok,
    false
  );

  const secret = 'unit_test_secret_abc';
  const orderId = 'order_ValidOrder123';
  const paymentId = 'pay_ValidPay12345';
  const signature = createRazorpaySignature(orderId, paymentId, secret);

  const okRes = handleVerifyRazorpayPayment(
    {
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    },
    { RAZORPAY_KEY_SECRET: secret }
  );
  assert.equal(okRes.status, 200);
  assert.equal(okRes.body.verified, true);

  const badRes = handleVerifyRazorpayPayment(
    {
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: 'f'.repeat(64),
    },
    { RAZORPAY_KEY_SECRET: secret }
  );
  assert.equal(badRes.status, 400);
  assert.equal(badRes.body.verified, false);
});

test('handleCreateRazorpayOrder returns 503 when server env vars are missing', async () => {
  const res = await handleCreateRazorpayOrder(
    {
      items: [{ id: 'cybersigil-bio-spine', price: 1099, quantity: 1 }],
      paymentMode: 'prepaid',
    },
    {}
  );
  assert.equal(res.status, 503);
  assert.equal(res.body.code, 'RAZORPAY_NOT_CONFIGURED');
});

test('parseFirestoreProductPrice parses integerValue and doubleValue and rejects out-of-range values', () => {
  assert.equal(
    parseFirestoreProductPrice({ fields: { price: { integerValue: '1899' } } }),
    1899
  );
  assert.equal(
    parseFirestoreProductPrice({ fields: { price: { doubleValue: 1499.4 } } }),
    1499
  );
  assert.equal(
    parseFirestoreProductPrice({ fields: { price: { integerValue: '1' } } }),
    null
  );
  assert.equal(parseFirestoreProductPrice({}), null);
});

test('resolveAuthoritativePriceMap overrides stale static catalog price (1999) with live Firestore admin price (1899)', async () => {
  const mockFetch = (async () => ({
    ok: true,
    json: async () => ({
      fields: { price: { integerValue: '1899' } },
    }),
  })) as unknown as typeof fetch;

  const priceMap = await resolveAuthoritativePriceMap(
    ['distressed-faith-sons-skull-hoodie'],
    { VITE_FIREBASE_PROJECT_ID: 'kartikane-c134c' },
    mockFetch
  );

  assert.equal(priceMap.get('distressed-faith-sons-skull-hoodie'), 1899);

  // Even if client tampers price to ₹100, breakdown enforces live Firestore ₹1,899
  const breakdown = calculatePayableBreakdown({
    items: [{ id: 'distressed-faith-sons-skull-hoodie', price: 100, quantity: 1 }],
    paymentMode: 'prepaid',
    catalogPriceMap: priceMap,
  });
  assert.equal(breakdown.amountPayableNowInr, 1899);
  assert.equal(breakdown.amountPayableNowPaise, 189900);
});
