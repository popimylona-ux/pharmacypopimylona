import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PayPalPayment } from "@/components/PayPalPayment";
import { PAYPAL_RESULT_KEY, paypalSdkUrl, type PayPalButtonsConfig } from "@/lib/paypal";

const { navigate, createPayPalOrderMock } = vi.hoisted(() => ({
  navigate: vi.fn(),
  createPayPalOrderMock: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/app-state", () => ({ useApp: () => ({ t: (_el: string, en: string) => en, lang: "en" }), euro: (n: number) => `€${n.toFixed(2)}` }));
vi.mock("@/lib/paypal.functions", () => ({ createPayPalOrder: createPayPalOrderMock }));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  sessionStorage.clear();
  delete (window as unknown as { paypal?: unknown }).paypal;
});

describe("PayPal checkout", () => {
  it("builds the official SDK URL with the client id, EUR and capture intent", () => {
    const url = paypalSdkUrl("test-client");
    expect(url.startsWith("https://www.paypal.com/sdk/js?")).toBe(true);
    expect(url).toContain("client-id=test-client");
    expect(url).toContain("currency=EUR");
    expect(url).toContain("intent=capture");
    expect(url).toContain("components=buttons");
  });

  async function mountCheckout() {
    vi.stubEnv("VITE_PAYPAL_CLIENT_ID", "test-client");
    let config: PayPalButtonsConfig | undefined;
    const renderButtons = vi.fn().mockResolvedValue(undefined);
    const Buttons = vi.fn((c: PayPalButtonsConfig) => {
      config = c;
      return { isEligible: () => true, render: renderButtons };
    });
    (window as unknown as { paypal?: unknown }).paypal = { Buttons };
    render(<PayPalPayment total={12.34} />);
    await waitFor(() => expect(renderButtons).toHaveBeenCalledOnce());
    if (!config) throw new Error("PayPal buttons were not configured");
    return config;
  }

  it("creates the order in cents through the authenticated server service", async () => {
    createPayPalOrderMock.mockResolvedValue({ orderId: "PAY-1" });
    const config = await mountCheckout();
    const orderId = await config.createOrder();
    expect(createPayPalOrderMock).toHaveBeenCalledWith({ data: { amount: 1234 } });
    expect(orderId).toBe("PAY-1");
  });

  it("stores the approved result and navigates to /payment/success", async () => {
    const config = await mountCheckout();
    await act(async () => config.onApprove());
    expect(navigate).toHaveBeenCalledWith({ to: "/payment/success" });
    expect(JSON.parse(sessionStorage.getItem(PAYPAL_RESULT_KEY) ?? "null")).toEqual({ status: "authorized", amount: 1234, sandbox: true });
  });

  it("navigates to /payment/failure on SDK error", async () => {
    const config = await mountCheckout();
    act(() => config.onError?.(new Error("boom")));
    expect(navigate).toHaveBeenCalledWith({ to: "/payment/failure" });
  });

  it("shows the unconfigured state when the buttons are not eligible", async () => {
    const Buttons = vi.fn(() => ({ isEligible: () => false, render: vi.fn() }));
    (window as unknown as { paypal?: unknown }).paypal = { Buttons };
    render(<PayPalPayment total={12.34} />);
    await waitFor(() => expect(document.body.textContent).toContain("PayPal is not available yet"));
  });
});
