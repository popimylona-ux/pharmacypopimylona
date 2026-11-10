import { describe, expect, it } from "vitest";
import { guestCheckoutSchema, guestTokenSchema, hashGuestToken, newGuestToken } from "@/lib/guest-checkout";
import { verifyPayPalCapture } from "@/lib/paypal-verification";

const input = () => ({ token: "a".repeat(64), items: [{ id: "12345678-1234-4234-8234-123456789012", quantity: 1 }], shipping: { full_name: "Guest Customer", phone: "6900000000", email: "guest@example.com", address: "", city: "", postal_code: "", notes: "", delivery_method: "pharmacy_pickup" } });
describe("guest orders without login", () => {
  it("accepts pharmacy pickup without an account or address", () => {
    expect(guestCheckoutSchema.parse(input()).shipping.delivery_method).toBe("pharmacy_pickup");
  });
  it("requires an email for guest contact", () => {
    const data = input(); data.shipping.email = "";
    expect(guestCheckoutSchema.safeParse(data).success).toBe(false);
  });
  it("requires an address for courier delivery", () => {
    const data = input(); data.shipping.delivery_method = "speedex";
    expect(guestCheckoutSchema.safeParse(data).success).toBe(false);
  });
  it("rejects empty orders", () => {
    const data = input(); data.items = [];
    expect(guestCheckoutSchema.safeParse(data).success).toBe(false);
  });
  it("requires a full random capability, not an order id", () => {
    expect(guestTokenSchema.safeParse("12345678-1234-4234-8234-123456789012").success).toBe(false);
    expect(guestTokenSchema.safeParse(newGuestToken()).success).toBe(true);
  });
  it("stores deterministic hashes instead of raw capabilities", async () => {
    expect(await hashGuestToken("a".repeat(64))).not.toBe("a".repeat(64));
    expect(await hashGuestToken("a".repeat(64))).toBe(await hashGuestToken("a".repeat(64)));
  });
  it("rejects another guest's PayPal capture", () => {
    const body = { status: "COMPLETED", purchase_units: [{ custom_id: "guest-a", payments: { captures: [{ id: "CAP-1", status: "COMPLETED", amount: { value: "12.34", currency_code: "EUR" } }] } }] };
    expect(() => verifyPayPalCapture(body, "guest-b", 1234)).toThrow();
    expect(verifyPayPalCapture(body, "guest-a", 1234)).toBe("CAP-1");
  });
});