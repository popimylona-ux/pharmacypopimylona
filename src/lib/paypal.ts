// Browser-safe PayPal SDK adapter. No secrets here — the Client ID is
// publishable; the secret never leaves the merchant server service.
export const PAYPAL_SDK_BASE = "https://www.paypal.com/sdk/js";
export const PAYPAL_RESULT_KEY = "paypal-payment-result";

export type PayPalButtonsConfig = {
  fundingSource?: string;
  createOrder: () => Promise<string>;
  onApprove: (approval?: { orderID?: string }) => void | Promise<void>;
  onCancel?: () => void;
  onError?: (error: unknown) => void;
};

export type PayPalButtonsInstance = {
  isEligible: () => boolean;
  render: (element: HTMLElement | null) => Promise<void>;
};

export type PayPalSdk = {
  Buttons?: (config: PayPalButtonsConfig) => PayPalButtonsInstance;
  FUNDING?: { PAYPAL?: string; CARD?: string };
};

export function paypalSdkUrl(clientId: string, currency = "EUR"): string {
  const params = new URLSearchParams({
    "client-id": clientId,
    currency,
    intent: "capture",
    components: "buttons",
  });
  return `${PAYPAL_SDK_BASE}?${params.toString()}`;
}

let loading: Promise<PayPalSdk | undefined> | null = null;

export function loadPayPal(src: string): Promise<PayPalSdk | undefined> {
  if (typeof window === "undefined") return Promise.resolve(undefined);
  const w = window as unknown as { paypal?: PayPalSdk };
  if (w.paypal) return Promise.resolve(w.paypal);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.onload = () => resolve((window as unknown as { paypal?: PayPalSdk }).paypal);
      script.onerror = () => {
        loading = null;
        reject(new Error("PayPal SDK failed to load"));
      };
      document.head.appendChild(script);
    });
  }
  return loading;
}

export type PayPalResult = { status: "captured"; amount: number; orderId: string };

export function readPayPalResult(): PayPalResult | null {
  try {
    const raw = sessionStorage.getItem(PAYPAL_RESULT_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PAYPAL_RESULT_KEY);
    const parsed = JSON.parse(raw) as PayPalResult;
    return parsed?.status === "captured" && typeof parsed.amount === "number" && typeof parsed.orderId === "string" ? parsed : null;
  } catch {
    return null;
  }
}
