import type { OrderLineItemInput, PaymentMode } from './razorpayPricing';

export interface RazorpayPaymentSuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface RazorpayPaymentFailedResponse {
  error?: {
    code?: string;
    description?: string;
    reason?: string;
  };
}

export interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  notes?: Record<string, string>;
  theme?: {
    color?: string;
  };
  modal?: {
    ondismiss?: () => void;
    escape?: boolean;
    confirm_close?: boolean;
  };
  handler: (response: RazorpayPaymentSuccessResponse) => void | Promise<void>;
}

export interface RazorpayInstance {
  open: () => void;
  on: (
    event: 'payment.failed',
    callback: (response: RazorpayPaymentFailedResponse) => void
  ) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayInstance;
  }
}

const RAZORPAY_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

let scriptPromise: Promise<boolean> | null = null;

/**
 * Loads the official Razorpay Checkout SDK once on demand.
 */
export function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') {
    return Promise.resolve(false);
  }
  if (typeof window.Razorpay === 'function') {
    return Promise.resolve(true);
  }
  if (scriptPromise) {
    return scriptPromise;
  }

  scriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_SCRIPT_SRC}"]`
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(typeof window.Razorpay === 'function'), {
        once: true,
      });
      existing.addEventListener(
        'error',
        () => {
          scriptPromise = null;
          resolve(false);
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve(typeof window.Razorpay === 'function');
    script.onerror = () => {
      script.remove();
      scriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return scriptPromise;
}

export interface CreateOrderSuccessData {
  orderId: string;
  amount: number;
  amountInr: number;
  totalOrderValueInr: number;
  balanceOnDeliveryInr: number;
  currency: string;
  keyId: string;
  receipt: string;
}

export async function createRazorpayOrderApi(params: {
  items: OrderLineItemInput[];
  paymentMode: PaymentMode;
  discountCode?: string;
  receipt?: string;
}): Promise<
  | { ok: true; data: CreateOrderSuccessData }
  | { ok: false; error: string; code?: string }
> {
  try {
    const response = await fetch('/api/razorpay/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok || typeof data.orderId !== 'string' || typeof data.keyId !== 'string') {
      return {
        ok: false,
        error:
          typeof data.error === 'string'
            ? data.error
            : 'Unable to initialize Razorpay checkout. Please try again.',
        code: typeof data.code === 'string' ? data.code : undefined,
      };
    }

    return {
      ok: true,
      data: {
        orderId: data.orderId,
        amount: Number(data.amount),
        amountInr: Number(data.amountInr),
        totalOrderValueInr: Number(data.totalOrderValueInr),
        balanceOnDeliveryInr: Number(data.balanceOnDeliveryInr),
        currency: typeof data.currency === 'string' ? data.currency : 'INR',
        keyId: data.keyId,
        receipt: typeof data.receipt === 'string' ? data.receipt : '',
      },
    };
  } catch {
    return {
      ok: false,
      error: 'Network error while connecting to the payment server. Please retry.',
      code: 'NETWORK_ERROR',
    };
  }
}

export async function verifyRazorpayPaymentApi(
  payload: RazorpayPaymentSuccessResponse
): Promise<
  | { ok: true; paymentId: string; orderId: string }
  | { ok: false; error: string; code?: string }
> {
  try {
    const response = await fetch('/api/razorpay/verify-payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok || data.verified !== true) {
      return {
        ok: false,
        error:
          typeof data.error === 'string'
            ? data.error
            : 'Payment verification failed on the server.',
        code: typeof data.code === 'string' ? data.code : undefined,
      };
    }

    return {
      ok: true,
      paymentId: String(data.paymentId || payload.razorpay_payment_id),
      orderId: String(data.orderId || payload.razorpay_order_id),
    };
  } catch {
    return {
      ok: false,
      error: 'Could not reach server to verify payment. Contact support with your Payment ID.',
      code: 'NETWORK_ERROR',
    };
  }
}
