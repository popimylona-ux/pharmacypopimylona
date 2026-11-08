import { describe, expect, it } from "vitest";
import { deliveryMethodSchema, trackingWebsite, validateShipment } from "@/lib/delivery";

describe("delivery and tracking rules", () => {
  it.each(["pharmacy_pickup", "speedex", "geniki_taxydromiki"])("accepts delivery choice %s", (method) => {
    expect(deliveryMethodSchema.parse(method)).toBe(method);
  });
  it("rejects other carriers", () => expect(deliveryMethodSchema.safeParse("other").success).toBe(false));
  it("uses the official Speedex tracking website", () => expect(trackingWebsite("speedex")).toBe("https://www.speedex.gr/isapohi.asp"));
  it("uses the official Geniki tracking website", () => expect(trackingWebsite("geniki_taxydromiki")).toBe("https://taxydromiki.com/"));
  it("does not offer courier tracking for pharmacy pickup", () => expect(trackingWebsite("pharmacy_pickup")).toBeNull());
  it("requires a voucher when dispatched to a courier", () => {
    expect(() => validateShipment("speedex", "shipped", "")).toThrow();
    expect(() => validateShipment("speedex", "shipped", "123456789")).not.toThrow();
  });
  it("allows ready for pickup only at the pharmacy", () => {
    expect(() => validateShipment("pharmacy_pickup", "ready_for_pickup", "")).not.toThrow();
    expect(() => validateShipment("geniki_taxydromiki", "ready_for_pickup", "12345")).toThrow();
  });
});