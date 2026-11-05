import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PayPalPayment } from "@/components/PayPalPayment";
import { PAYPAL_RESULT_KEY, paypalSdkUrl, type PayPalButtonsConfig } from "@/lib/paypal";
import { PAYPAL_API_BASE } from "@/lib/paypal-config";
import { verifyPayPalCapture, type PayPalOrderResponse } from "@/lib/paypal-verification";

const { navigate, createPayPalOrderMock, capturePayPalOrderMock, onPaid } = vi.hoisted(() => ({
  navigate: vi.fn(),
  createPayPalOrderMock: vi.fn(),
  capturePayPalOrderMock: vi.fn(),
  onPaid: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/app-state", () => ({ useApp: () => ({ t: (_el: string, en: string) => en, lang: "en" }), euro: (n: number) => `€${n.toFixed(2)}` }));
vi.mock("@/lib/paypal.functions", () => ({ createPayPalOrder: createPayPalOrderMock, capturePayPalOrder: capturePayPalOrderMock }));
const items = [{ id: "product-1", quantity: 2 }];
const shipping = { full_name: "Test Customer", phone: "2100000000", address: "Test 1", city: "Athens", postal_code: "10000", notes: "" };

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  sessionStorage.clear();
  delete (window as unknown as { paypal?: unknown }).paypal;
});

describe("PayPal checkout", () => {
  it("uses the Live PayPal API", () => {
    expect(PAYPAL_API_BASE).toBe("https://api-m.paypal.com");
  });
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
    render(<PayPalPayment total={12.34} items={items} shipping={shipping} onPaid={onPaid} />);
    await waitFor(() => expect(renderButtons).toHaveBeenCalledOnce());
    if (!config) throw new Error("PayPal buttons were not configured");
    return config;
  }

  it("sends product quantities and shipping, not browser prices, to create the order", async () => {
    createPayPalOrderMock.mockResolvedValue({ orderId: "PAY-1" });
    const config = await mountCheckout();
    const orderId = await config.createOrder();
    expect(createPayPalOrderMock).toHaveBeenCalledWith({ data: { items, shipping } });
    expect(orderId).toBe("PAY-1");
  });

  it("only clears the cart and navigates after capture and saved order", async () => {
    capturePayPalOrderMock.mockResolvedValue({ orderId: "shop-order-1", amount: 1234 });
    const config = await mountCheckout();
    await act(async () => config.onApprove({ orderID: "PAYPAL-1" }));
    expect(capturePayPalOrderMock).toHaveBeenCalledWith({ data: { paypalOrderId: "PAYPAL-1" } });
    expect(onPaid).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith({ to: "/payment/success" });
    expect(JSON.parse(sessionStorage.getItem(PAYPAL_RESULT_KEY) ?? "null")).toEqual({ status: "captured", amount: 1234, orderId: "shop-order-1" });
  });

  it("retains the cart and never reports success when capture fails", async () => {
    capturePayPalOrderMock.mockRejectedValue(new Error("capture failed"));
    const config = await mountCheckout();
    await act(async () => config.onApprove({ orderID: "PAYPAL-1" }));
    expect(onPaid).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(PAYPAL_RESULT_KEY)).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
    act(() => config.onError?.(new Error("secondary SDK error")));
    expect(onPaid).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("keeps the customer in the cart on SDK error", async () => {
    const config = await mountCheckout();
    act(() => config.onError?.(new Error("boom")));
    expect(navigate).not.toHaveBeenCalled();
    expect(onPaid).not.toHaveBeenCalled();
  });

  it("keeps products and the current page when payment is cancelled", async () => {
    const config = await mountCheckout();
    act(() => config.onCancel?.());
    expect(navigate).not.toHaveBeenCalled();
    expect(onPaid).not.toHaveBeenCalled();
    expect(capturePayPalOrderMock).not.toHaveBeenCalled();
  });

  it("does not clear the cart or navigate when order creation fails", async () => {
    createPayPalOrderMock.mockRejectedValue(new Error("PayPal authentication failed"));
    const config = await mountCheckout();
    await act(async () => { await expect(config.createOrder()).rejects.toThrow("PayPal authentication failed"); });
    act(() => config.onError?.(new Error("SDK error")));
    expect(navigate).not.toHaveBeenCalled();
    expect(onPaid).not.toHaveBeenCalled();
    expect(capturePayPalOrderMock).not.toHaveBeenCalled();
  });

  it("renders only the card button when the card payment method is chosen", async () => {
    let config: PayPalButtonsConfig | undefined;
    const Buttons = vi.fn((c: PayPalButtonsConfig) => {
      config = c;
      return { isEligible: () => true, render: vi.fn().mockResolvedValue(undefined) };
    });
    (window as unknown as { paypal?: unknown }).paypal = { Buttons, FUNDING: { PAYPAL: "paypal", CARD: "card" } };
    render(<PayPalPayment total={12.34} items={items} shipping={shipping} onPaid={onPaid} funding="card" />);
    await waitFor(() => expect(config?.fundingSource).toBe("card"));
    expect(document.body.textContent).toContain("Secure card payment.");
  });

  it("renders the PayPal wallet button for the PayPal payment method", async () => {
    const config = await mountCheckout();
    expect(config.fundingSource).toBeUndefined();
    expect(document.body.textContent).toContain("Secure payment with PayPal.");
  });

  it("shows the unconfigured state when the buttons are not eligible", async () => {
    const Buttons = vi.fn(() => ({ isEligible: () => false, render: vi.fn() }));
    (window as unknown as { paypal?: unknown }).paypal = { Buttons };
    render(<PayPalPayment total={12.34} />);
    await waitFor(() => expect(document.body.textContent).toContain("PayPal is not available yet"));
  });
});

describe("server capture verification", () => {
  const completed = (): PayPalOrderResponse => ({ status: "COMPLETED", purchase_units: [{ custom_id: "customer-1", payments: { captures: [{ id: "CAPTURE-1", status: "COMPLETED", amount: { value: "12.34", currency_code: "EUR" } }] } }] });
  it("accepts only a completed EUR capture for the expected customer and amount", () => {
    expect(verifyPayPalCapture(completed(), "customer-1", 1234)).toBe("CAPTURE-1");
  });
  it("rejects another customer's approved payment", () => {
    expect(() => verifyPayPalCapture(completed(), "customer-2", 1234)).toThrow();
  });
  it("rejects a capture with a different total", () => {
    expect(() => verifyPayPalCapture(completed(), "customer-1", 2000)).toThrow();
  });
  it("rejects a non-EUR payment", () => {
    const body = completed();
    const amount = body.purchase_units?.[0]?.payments?.captures?.[0]?.amount;
    if (amount) amount.currency_code = "USD";
    expect(() => verifyPayPalCapture(body, "customer-1", 1234)).toThrow();
  });
  it("rejects approval without a completed capture", () => {
    const body = completed();
    body.status = "APPROVED";
    expect(() => verifyPayPalCapture(body, "customer-1", 1234)).toThrow();
  });
});
