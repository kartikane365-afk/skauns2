import crypto from 'node:crypto';
import { products } from '../../src/data/products.ts';
import { directFirebaseConfig } from '../../src/lib/firebaseConfig.ts';
import {
  MAX_ITEM_PRICE_INR,
  MIN_ITEM_PRICE_INR,
  calculatePayableBreakdown,
  sanitizeReceipt,
  validateCreateOrderPayload,
  validateVerifyPaymentPayload,
} from '../../src/utils/razorpayPricing.ts';

const STATIC_CATALOG_PRICE_MAP: ReadonlyMap<string, number> = new Map(
  products.map((product) => [product.id, product.price])
);

export interface ApiJsonResponse {
  status: number;
  body: Record<string, unknown>;
}

/**
 * Extracts a validated INR unit price from a Cloud Firestore REST document payload.
 */
export function parseFirestoreProductPrice(doc: unknown): number | null {
  if (!doc || typeof doc !== 'object') {
    return null;
  }
  const fields = (doc as Record<string, unknown>).fields;
  if (!fields || typeof fields !== 'object') {
    return null;
  }
  const priceField = (fields as Record<string, unknown>).price;
  if (!priceField || typeof priceField !== 'object') {
    return null;
  }
  const pf = priceField as Record<string, unknown>;
  const rawValue =
    pf.integerValue !== undefined
      ? Number(pf.integerValue)
      : pf.doubleValue !== undefined
        ? Number(pf.doubleValue)
        : Number.NaN;

  if (
    !Number.isFinite(rawValue) ||
    rawValue < MIN_ITEM_PRICE_INR ||
    rawValue > MAX_ITEM_PRICE_INR
  ) {
    return null;
  }
  return Math.round(rawValue);
}

/**
 * Resolves live authoritative product prices from Firestore `store_products/{id}`
 * (admin-write-only) with fallback to static catalog defaults.
 */
export async function resolveAuthoritativePriceMap(
  itemIds: string[],
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: typeof fetch = fetch
): Promise<Map<string, number>> {
  const priceMap = new Map<string, number>(STATIC_CATALOG_PRICE_MAP);
  const projectId =
    env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    env.FIREBASE_PROJECT_ID?.trim() ||
    directFirebaseConfig.projectId;

  if (!projectId) {
    return priceMap;
  }

  const uniqueSafeIds = Array.from(
    new Set(itemIds.filter((id) => /^[a-zA-Z0-9_-]{1,120}$/.test(id)))
  );

  await Promise.all(
    uniqueSafeIds.map(async (id) => {
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        projectId
      )}/databases/(default)/documents/store_products/${encodeURIComponent(
        id
      )}?mask.fieldPaths=price`;

      try {
        const res = await fetchImpl(url, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(3500),
        });
        if (!res.ok) {
          return;
        }
        const doc = await res.json().catch(() => null);
        const livePrice = parseFirestoreProductPrice(doc);
        if (livePrice !== null) {
          priceMap.set(id, livePrice);
        }
      } catch {
        // Fallback to static catalog price if Firestore REST is temporarily unreachable
      }
    })
  );

  return priceMap;
}

/**
 * Generates the Razorpay HMAC-SHA256 payment signature for a given order + payment ID.
 */
export function createRazorpaySignature(
  orderId: string,
  paymentId: string,
  secret: string
): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

/**
 * Verifies a Razorpay payment signature in constant time to prevent timing attacks.
 */
export function verifyRazorpaySignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  secret: string;
}): boolean {
  if (!params.secret || !params.orderId || !params.paymentId || !params.signature) {
    return false;
  }

  const expectedHex = createRazorpaySignature(
    params.orderId,
    params.paymentId,
    params.secret
  );

  try {
    const providedBuf = Buffer.from(params.signature.trim().toLowerCase(), 'hex');
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (providedBuf.length !== expectedBuf.length || expectedBuf.length !== 32) {
      return false;
    }
    return crypto.timingSafeEqual(providedBuf, expectedBuf);
  } catch {
    return false;
  }
}

/**
 * Core server handler for POST /api/razorpay/create-order.
 * Reads RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET strictly from server process.env
 * and resolves live product prices from Firestore store_products.
 */
export async function handleCreateRazorpayOrder(
  rawBody: unknown,
  env: NodeJS.ProcessEnv = process.env
): Promise<ApiJsonResponse> {
  const validation = validateCreateOrderPayload(rawBody);
  if (!validation.ok) {
    return {
      status: 400,
      body: { error: validation.error, code: 'INVALID_PAYLOAD' },
    };
  }

  const keyId = env.RAZORPAY_KEY_ID?.trim();
  const keySecret = env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    return {
      status: 503,
      body: {
        error:
          'Online payment gateway is being configured on the server. Please add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in your server environment variables.',
        code: 'RAZORPAY_NOT_CONFIGURED',
      },
    };
  }

  const authoritativePriceMap = await resolveAuthoritativePriceMap(
    validation.data.items.map((item) => item.id),
    env
  );

  const breakdown = calculatePayableBreakdown({
    items: validation.data.items,
    paymentMode: validation.data.paymentMode,
    discountCode: validation.data.discountCode,
    catalogPriceMap: authoritativePriceMap,
  });

  const receipt = sanitizeReceipt(validation.data.receipt);
  const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;

  try {
    const razorpayRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: breakdown.amountPayableNowPaise,
        currency: 'INR',
        receipt,
        notes: {
          payment_mode: breakdown.paymentMode,
          total_order_inr: String(breakdown.totalOrderValueInr),
          cod_balance_inr: String(breakdown.balanceOnDeliveryInr),
        },
      }),
    });

    const data = (await razorpayRes.json().catch(() => ({}))) as Record<string, unknown>;

    if (!razorpayRes.ok || typeof data.id !== 'string') {
      const errObj = data.error as Record<string, unknown> | undefined;
      const upstreamDesc =
        typeof errObj?.description === 'string'
          ? errObj.description
          : 'Razorpay could not initialize the order.';
      return {
        status: 502,
        body: {
          error: upstreamDesc,
          code: 'RAZORPAY_ORDER_FAILED',
        },
      };
    }

    return {
      status: 200,
      body: {
        orderId: data.id,
        amount: breakdown.amountPayableNowPaise,
        amountInr: breakdown.amountPayableNowInr,
        totalOrderValueInr: breakdown.totalOrderValueInr,
        balanceOnDeliveryInr: breakdown.balanceOnDeliveryInr,
        currency: 'INR',
        keyId,
        receipt,
      },
    };
  } catch {
    return {
      status: 502,
      body: {
        error: 'Unable to reach Razorpay payment gateway. Please try again in a moment.',
        code: 'RAZORPAY_NETWORK_ERROR',
      },
    };
  }
}

/**
 * Core server handler for POST /api/razorpay/verify-payment.
 * Cryptographically validates Razorpay's HMAC-SHA256 signature using RAZORPAY_KEY_SECRET.
 */
export function handleVerifyRazorpayPayment(
  rawBody: unknown,
  env: NodeJS.ProcessEnv = process.env
): ApiJsonResponse {
  const validation = validateVerifyPaymentPayload(rawBody);
  if (!validation.ok) {
    return {
      status: 400,
      body: { verified: false, error: validation.error, code: 'INVALID_PAYLOAD' },
    };
  }

  const keySecret = env.RAZORPAY_KEY_SECRET?.trim();
  if (!keySecret) {
    return {
      status: 503,
      body: {
        verified: false,
        error: 'Payment verification secret is not configured on the server.',
        code: 'RAZORPAY_NOT_CONFIGURED',
      },
    };
  }

  const isValid = verifyRazorpaySignature({
    orderId: validation.data.razorpay_order_id,
    paymentId: validation.data.razorpay_payment_id,
    signature: validation.data.razorpay_signature,
    secret: keySecret,
  });

  if (!isValid) {
    return {
      status: 400,
      body: {
        verified: false,
        error: 'Payment signature verification failed. Order was not confirmed.',
        code: 'INVALID_SIGNATURE',
      },
    };
  }

  return {
    status: 200,
    body: {
      verified: true,
      orderId: validation.data.razorpay_order_id,
      paymentId: validation.data.razorpay_payment_id,
    },
  };
}
