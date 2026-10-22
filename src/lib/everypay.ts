export const EVERYPAY_SDK_URL = "https://sandbox-js.everypay.gr/v3";
export const EVERYPAY_RESULT_KEY = "everypay-iris-result";

export type EveryPayResponse = { onLoad?: boolean; response?: string; token?: string; uuid?: string };
export type IrisSessionHandler = (data: unknown) => Promise<string>;
export type EveryPayResult = { status: "authorized" | "failed"; token?: string; amount: number; sandbox: true };

export function irisPayformOptions(publicKey: string, total: number, locale: "el" | "en", email: string, sessionHandler: IrisSessionHandler) {
  const amount = Math.round(total * 100);
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("Invalid payment amount");
  return {
    pk: publicKey,
    amount,
    locale,
    data: { email },
    otherPaymentMethods: {
      iris: { merchantName: "Φαρμακείο Πόπη Μυλωνά", country: "GR", sessionHandler },
    },
  };
}

export function paymentOutcome(response: EveryPayResponse): "authorized" | "failed" | null {
  if (response.onLoad) return null;
  if (response.response === "success") return response.token?.trim() ? "authorized" : "failed";
  if (response.response === "error" || response.response === "failure") return "failed";
  return null;
}

type EveryPaySdk = {
  payform: (options: ReturnType<typeof irisPayformOptions>, callback: (response: EveryPayResponse) => void) => void;
};

declare global {
  interface Window { everypay?: EveryPaySdk }
}

let sdkPromise: Promise<EveryPaySdk> | undefined;

// Called only from checkout effects/handlers; importing this module is SSR safe.
export function loadEveryPay(): Promise<EveryPaySdk> {
  if (window.everypay) return Promise.resolve(window.everypay);
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise<EveryPaySdk>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = EVERYPAY_SDK_URL;
    script.async = true;
    const timeout = window.setTimeout(() => fail(), 20000);
    const fail = () => {
      window.clearTimeout(timeout);
      script.remove();
      reject(new Error("EveryPay SDK unavailable"));
    };
    script.onload = () => {
      window.clearTimeout(timeout);
      if (window.everypay) resolve(window.everypay);
      else fail();
    };
    script.onerror = fail;
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    sdkPromise = undefined;
    throw error;
  });
  return sdkPromise;
}

export function readEveryPayResult(): EveryPayResult | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(EVERYPAY_RESULT_KEY) ?? "null");
    if (!value || value.sandbox !== true || !Number.isSafeInteger(value.amount) || value.amount <= 0) return null;
    if (value.status !== "authorized" && value.status !== "failed") return null;
    if (value.status === "authorized" && (typeof value.token !== "string" || !value.token.trim())) return null;
    return value;
  } catch { return null; }
}