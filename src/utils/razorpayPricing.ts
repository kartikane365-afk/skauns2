export type PaymentMode = 'prepaid' | 'cod';

export const COD_ADVANCE_INR = 99;
export const MIN_ITEM_PRICE_INR = 99;
export const MAX_ITEM_PRICE_INR = 200000;
export const MAX_ITEM_QUANTITY = 25;
export const MAX_CART_LINE_ITEMS = 50;

export interface OrderLineItemInput {
  id: string;
  price: number;
  quantity: number;
  size?: string;
}

export interface CreateOrderRequestBody {
  items: OrderLineItemInput[];
  paymentMode: PaymentMode;
  discountCode?: string;
  receipt?: string;
}

export interface VerifyPaymentRequestBody {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface PayableBreakdown {
  subtotalInr: number;
  discountInr: number;
  discountCodeApplied: string;
  totalOrderValueInr: number;
  amountPayableNowInr: number;
  amountPayableNowPaise: number;
  balanceOnDeliveryInr: number;
  paymentMode: PaymentMode;
}

/**
 * Computes discount strictly for recognized storefront promo codes.
 * Matches CartContext rules so server and client stay synchronized.
 */
export function calculatePromoDiscount(subtotalInr: number, rawCode?: string): {
  discountInr: number;
  discountCodeApplied: string;
} {
  if (!Number.isFinite(subtotalInr) || subtotalInr <= 0 || typeof rawCode !== 'string') {
    return { discountInr: 0, discountCodeApplied: '' };
  }

  const code = rawCode.trim().toUpperCase();
  if (code === 'VOID10' || code === 'SKAUNS10') {
    return {
      discountInr: Math.round(subtotalInr * 0.1),
      discountCodeApplied: code,
    };
  }
  if (code === 'SYNDICATE') {
    return {
      discountInr: Math.min(subtotalInr, 300),
      discountCodeApplied: code,
    };
  }
  return { discountInr: 0, discountCodeApplied: '' };
}

/**
 * Sanitizes a Razorpay receipt identifier (max 40 chars, alphanumeric + _ -).
 */
export function sanitizeReceipt(rawReceipt?: string): string {
  const cleaned =
    typeof rawReceipt === 'string'
      ? rawReceipt.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40)
      : '';
  if (cleaned.length >= 4) {
    return cleaned;
  }
  return `SKN-${Date.now().toString(36).toUpperCase()}`;
}

/**
 * Validates raw JSON payload for POST /api/razorpay/create-order.
 */
export function validateCreateOrderPayload(
  raw: unknown
): { ok: true; data: CreateOrderRequestBody } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid request body.' };
  }

  const body = raw as Record<string, unknown>;
  const paymentMode = body.paymentMode;
  if (paymentMode !== 'prepaid' && paymentMode !== 'cod') {
    return { ok: false, error: 'Invalid payment mode. Must be "prepaid" or "cod".' };
  }

  if (!Array.isArray(body.items) || body.items.length === 0) {
    return { ok: false, error: 'Your bag is empty.' };
  }

  if (body.items.length > MAX_CART_LINE_ITEMS) {
    return { ok: false, error: 'Too many line items in a single order.' };
  }

  const items: OrderLineItemInput[] = [];
  for (const entry of body.items) {
    if (!entry || typeof entry !== 'object') {
      return { ok: false, error: 'Invalid item entry in bag.' };
    }
    const item = entry as Record<string, unknown>;
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    const quantity = typeof item.quantity === 'number' ? item.quantity : Number.NaN;
    const price = typeof item.price === 'number' ? item.price : Number.NaN;
    const size = typeof item.size === 'string' ? item.size.trim().slice(0, 16) : undefined;

    if (!id || id.length > 120) {
      return { ok: false, error: 'Invalid product identifier.' };
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_ITEM_QUANTITY) {
      return { ok: false, error: 'Invalid item quantity.' };
    }
    if (!Number.isFinite(price) || price < MIN_ITEM_PRICE_INR || price > MAX_ITEM_PRICE_INR) {
      return { ok: false, error: 'Invalid item unit price.' };
    }

    items.push({
      id,
      price: Math.round(price),
      quantity,
      size,
    });
  }

  const discountCode =
    typeof body.discountCode === 'string' ? body.discountCode.trim().slice(0, 32) : '';
  const receipt =
    typeof body.receipt === 'string' ? body.receipt.trim().slice(0, 40) : undefined;

  return {
    ok: true,
    data: {
      items,
      paymentMode,
      discountCode,
      receipt,
    },
  };
}

/**
 * Validates raw JSON payload for POST /api/razorpay/verify-payment.
 */
export function validateVerifyPaymentPayload(
  raw: unknown
): { ok: true; data: VerifyPaymentRequestBody } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid verification payload.' };
  }

  const body = raw as Record<string, unknown>;
  const orderId =
    typeof body.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
  const paymentId =
    typeof body.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
  const signature =
    typeof body.razorpay_signature === 'string' ? body.razorpay_signature.trim() : '';

  if (!/^order_[a-zA-Z0-9]{6,40}$/.test(orderId)) {
    return { ok: false, error: 'Invalid Razorpay order ID format.' };
  }
  if (!/^pay_[a-zA-Z0-9]{6,40}$/.test(paymentId)) {
    return { ok: false, error: 'Invalid Razorpay payment ID format.' };
  }
  if (!/^[a-fA-F0-9]{64}$/.test(signature)) {
    return { ok: false, error: 'Invalid Razorpay payment signature format.' };
  }

  return {
    ok: true,
    data: {
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    },
  };
}

/**
 * Calculates server-authoritative order totals and paise amount for Razorpay.
 * If an item ID exists in `catalogPriceMap`, the server enforces the authoritative
 * catalog price rather than trusting client-supplied unit prices.
 */
export function calculatePayableBreakdown(params: {
  items: OrderLineItemInput[];
  paymentMode: PaymentMode;
  discountCode?: string;
  catalogPriceMap?: ReadonlyMap<string, number>;
}): PayableBreakdown {
  let subtotalInr = 0;
  for (const item of params.items) {
    const authoritativePrice = params.catalogPriceMap?.get(item.id) ?? Math.round(item.price);
    subtotalInr += authoritativePrice * item.quantity;
  }

  const { discountInr, discountCodeApplied } = calculatePromoDiscount(
    subtotalInr,
    params.discountCode
  );
  const totalOrderValueInr = Math.max(1, subtotalInr - discountInr);

  const amountPayableNowInr =
    params.paymentMode === 'cod'
      ? Math.min(COD_ADVANCE_INR, totalOrderValueInr)
      : totalOrderValueInr;

  const balanceOnDeliveryInr =
    params.paymentMode === 'cod'
      ? Math.max(0, totalOrderValueInr - amountPayableNowInr)
      : 0;

  return {
    subtotalInr,
    discountInr,
    discountCodeApplied,
    totalOrderValueInr,
    amountPayableNowInr,
    amountPayableNowPaise: Math.round(amountPayableNowInr * 100),
    balanceOnDeliveryInr,
    paymentMode: params.paymentMode,
  };
}
