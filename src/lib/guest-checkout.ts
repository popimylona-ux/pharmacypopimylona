import { z } from "zod";
import { deliveryMethodSchema } from "./delivery";

export const GUEST_ORDER_KEY = "guest-order-token";
export const guestTokenSchema = z.string().regex(/^[a-f0-9]{64}$/);
export const guestCheckoutSchema = z.object({
  token: guestTokenSchema,
  items: z.array(z.object({ id: z.string().uuid(), quantity: z.number().int().min(1).max(999) })).min(1).max(100),
  shipping: z.object({
    full_name: z.string().trim().min(1).max(200),
    phone: z.string().trim().min(1).max(100),
    email: z.string().trim().email().max(254),
    address: z.string().trim().max(500),
    city: z.string().trim().max(200),
    postal_code: z.string().trim().max(50),
    notes: z.string().trim().max(500),
    delivery_method: deliveryMethodSchema,
  }).refine((s) => s.delivery_method === "pharmacy_pickup" || s.address.length > 0, { message: "Address is required for courier delivery" }),
});

export async function hashGuestToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(guestTokenSchema.parse(token)));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function newGuestToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
}