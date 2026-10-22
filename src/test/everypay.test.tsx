import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EveryPayIrisPayment } from "@/components/EveryPayIrisPayment";
import { EVERYPAY_RESULT_KEY, EVERYPAY_SDK_URL, irisPayformOptions, paymentOutcome, type EveryPayResponse } from "@/lib/everypay";

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));
vi.mock("@/lib/app-state", () => ({ useApp: () => ({ t: (_el: string, en: string) => en, lang: "en" }), euro: (n: number) => `€${n.toFixed(2)}` }));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  sessionStorage.clear();
  delete window.everypay;
});

describe("EveryPay IRIS checkout", () => {
  it("uses the requested official sandbox SDK", () => {
    expect(EVERYPAY_SDK_URL).toBe("https://sandbox-js.everypay.gr/v3");
  });

  it("configures IRIS for Greece with the merchant session handler and cents", () => {
    const handler = vi.fn().mockResolvedValue("signature");
    const options = irisPayformOptions("test-public", 12.34, "el", "test@example.com", handler);
    expect(options.amount).toBe(1234);
    expect(options.otherPaymentMethods.iris.country).toBe("GR");
    expect(options.otherPaymentMethods.iris.sessionHandler).toBe(handler);
  });

  it("does not treat form loading as a completed transaction", () => {
    expect(paymentOutcome({ onLoad: true })).toBeNull();
  });

  it("rejects a success response without an API token", () => {
    expect(paymentOutcome({ response: "success" })).toBe("failed");
  });

  async function mountCheckout() {
    vi.stubEnv("VITE_EVERYPAY_PUBLIC_KEY", "test-public");
    let callback: ((response: EveryPayResponse) => void) | undefined;
    const payform = vi.fn((_options, handler) => { callback = handler; });
    window.everypay = { payform };
    render(<EveryPayIrisPayment total={12.34} email="test@example.com" createSession={vi.fn().mockResolvedValue("signature")} />);
    await waitFor(() => expect(payform).toHaveBeenCalledOnce());
    if (!callback) throw new Error("SDK callback was not registered");
    return callback;
  }

  it("retains the returned API token and navigates to /payment/success", async () => {
    const callback = await mountCheckout();
    act(() => callback({ response: "success", token: "sandbox-test-token" }));
    expect(navigate).toHaveBeenCalledWith({ to: "/payment/success" });
    expect(JSON.parse(sessionStorage.getItem(EVERYPAY_RESULT_KEY) ?? "null")).toEqual({ status: "authorized", token: "sandbox-test-token", amount: 1234, sandbox: true });
  });

  it("navigates to /payment/failure for failed transactions", async () => {
    const callback = await mountCheckout();
    act(() => callback({ response: "error" }));
    expect(navigate).toHaveBeenCalledWith({ to: "/payment/failure" });
  });

  it("ignores duplicate completion callbacks", async () => {
    const callback = await mountCheckout();
    act(() => { callback({ response: "success", token: "sandbox-test-token" }); callback({ response: "error" }); });
    expect(navigate).toHaveBeenCalledOnce();
  });
});