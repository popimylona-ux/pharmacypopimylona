import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PAYPAL_API_BASE, PAYPAL_CLIENT_ID } from "@/lib/paypal-config";
import { verifyPayPalCapture, type PayPalOrderResponse } from "@/lib/paypal-verification";
import { deliveryMethodSchema } from "@/lib/delivery";
import { guestCheckoutSchema, guestTokenSchema, hashGuestToken } from "@/lib/guest-checkout";
import { z } from "zod";

// Live API. The PayPal secret is read inside the handler only — it must
// never reach the browser bundle.

type CartLine = { id: string; quantity: number };
type Shipping = { full_name: string; phone: string; address: string; city: string; postal_code: string; notes: string; delivery_method?: string };

async function paypalAccessToken(clientId: string | undefined, secret: string | undefined): Promise<string> {
  if (!clientId || !secret) throw new Error("PayPal is not configured");
  if (clientId !== PAYPAL_CLIENT_ID) throw new Error("PayPal Live credentials must be updated");
  const res = await fetch(`${PAYPAL_API_BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${clientId}:${secret}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) throw new Error("PayPal authentication failed");
  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) throw new Error("PayPal authentication failed");
  return data.access_token;
}

function validateItems(items: unknown): CartLine[] {
  if (!Array.isArray(items) || items.length === 0 || items.length > 100) throw new Error("Invalid cart");
  return items.map((i) => {
    const line = i as CartLine;
    if (typeof line?.id !== "string" || !Number.isInteger(line.quantity) || line.quantity <= 0 || line.quantity > 999)
      throw new Error("Invalid cart");
    return { id: line.id, quantity: line.quantity };
  });
}

// Prices always come from the products table, never from the browser.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function priceCart(supabase: any, items: CartLine[]) {
  const { data, error } = await supabase.from("products").select("id, name_el, price").in("id", items.map((i) => i.id));
  if (error || !data) throw new Error("Could not load products");
  const lines = items.map((i) => {
    const p = (data as { id: string; name_el: string; price: number }[]).find((d) => d.id === i.id);
    if (!p) throw new Error("Product not found");
    return { product_id: p.id, name: p.name_el, price: Number(p.price), quantity: i.quantity };
  });
  const cents = lines.reduce((s, l) => s + Math.round(l.price * 100) * l.quantity, 0);
  return { lines, cents };
}

function validateShipping(s: Shipping): Shipping {
  const delivery_method = deliveryMethodSchema.parse(s?.delivery_method ?? "speedex");
  if (!s || !s.full_name?.trim() || !s.phone?.trim() || (delivery_method !== "pharmacy_pickup" && !s.address?.trim())) throw new Error("Missing shipping details");
  const clip = (v: unknown) => String(v ?? "").trim().slice(0, 500);
  return { full_name: clip(s.full_name), phone: clip(s.phone), address: clip(s.address), city: clip(s.city), postal_code: clip(s.postal_code), notes: clip(s.notes), delivery_method };
}

export const createPayPalOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { items: CartLine[]; shipping: Shipping }) => ({ items: validateItems(input?.items), shipping: validateShipping(input?.shipping) }))
  .handler(async ({ data, context }) => {
    const { cents, lines } = await priceCart(context.supabase, data.items);
    if (cents <= 0) throw new Error("Invalid cart total");
    const token = await paypalAccessToken(process.env["PAYPAL_CLIENT_ID"], process.env["PAYPAL_CLIENT_SECRET"]);
    const res = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [{ custom_id: context.userId, amount: { currency_code: "EUR", value: (cents / 100).toFixed(2) } }],
      }),
    });
    if (!res.ok) throw new Error("Could not create PayPal order");
    const order = (await res.json()) as { id?: string };
    if (!order.id) throw new Error("Could not create PayPal order");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("paypal_checkouts").insert({ paypal_order_id: order.id, user_id: context.userId, amount_cents: cents, lines, shipping: data.shipping });
    if (error) throw new Error("Could not save checkout");
    return { orderId: order.id };
  });

// Captures the approved PayPal order on the server, verifies the charged
// amount, and only then records the shop order.
export const capturePayPalOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { paypalOrderId: string }) => {
    if (typeof input?.paypalOrderId !== "string" || !/^[A-Z0-9-]{5,40}$/i.test(input.paypalOrderId)) throw new Error("Invalid order");
    return { paypalOrderId: input.paypalOrderId };
  })
  .handler(async ({ data, context }) => {
    const { data: checkout, error: checkoutError } = await context.supabase.from("paypal_checkouts").select("amount_cents, shop_order_id").eq("paypal_order_id", data.paypalOrderId).eq("user_id", context.userId).single();
    if (checkoutError || !checkout) throw new Error("Checkout not found");
    const cents = Number(checkout.amount_cents);
    if (checkout.shop_order_id) return { orderId: checkout.shop_order_id, amount: cents };
    const token = await paypalAccessToken(process.env["PAYPAL_CLIENT_ID"], process.env["PAYPAL_CLIENT_SECRET"]);
    const res = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders/${data.paypalOrderId}/capture`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "PayPal-Request-Id": `capture-${data.paypalOrderId}` },
    });
    let body = (await res.json().catch(() => ({}))) as PayPalOrderResponse;
    // A retry after a captured payment must recover rather than charge again.
    if (!res.ok) {
      const recovered = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders/${data.paypalOrderId}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!recovered.ok) throw new Error("Payment could not be verified; do not pay again before checking your orders");
      body = await recovered.json() as PayPalOrderResponse;
    }
    const captureId = verifyPayPalCapture(body, context.userId, cents);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: orderId, error } = await supabaseAdmin.rpc("finalize_paypal_checkout", { p_paypal_order_id: data.paypalOrderId, p_user_id: context.userId, p_capture_id: captureId, p_amount_cents: cents });
    if (error || !orderId) throw new Error("Payment captured but order confirmation is pending; do not pay again");
    return { orderId, amount: cents };
  });

// Guest capability tokens authorize exactly one checkout, without creating an
// anonymous account or granting public access to orders/customer details.
export const placeGuestOrder = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => guestCheckoutSchema.extend({ payment: z.enum(["cash_on_delivery", "paypal"]) }).parse(input))
  .handler(async ({ data }) => {
    const hash = await hashGuestToken(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing, error: existingError } = await supabaseAdmin.from("guest_checkouts").select("paypal_order_id, shop_order_id").eq("token_hash", hash).maybeSingle();
    if (existingError) throw new Error("Could not load checkout");
    if (existing) {
      if (existing.shop_order_id || existing.paypal_order_id) return { orderId: existing.shop_order_id, paypalOrderId: existing.paypal_order_id };
      const { data: orderId, error } = await supabaseAdmin.rpc("finalize_guest_checkout", { p_token_hash: hash });
      if (error || !orderId) throw new Error("Could not confirm order; please retry");
      return { orderId, paypalOrderId: null };
    }
    const { cents, lines } = await priceCart(supabaseAdmin, data.items);
    if (cents <= 0) throw new Error("Invalid cart total");
    let paypalOrderId: string | null = null;
    if (data.payment === "paypal") {
      const token = await paypalAccessToken(process.env["PAYPAL_CLIENT_ID"], process.env["PAYPAL_CLIENT_SECRET"]);
      const response = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "PayPal-Request-Id": `guest-${hash.slice(0, 32)}` },
        body: JSON.stringify({ intent: "CAPTURE", purchase_units: [{ custom_id: hash, amount: { currency_code: "EUR", value: (cents / 100).toFixed(2) } }] }),
      });
      if (!response.ok) throw new Error("Could not create PayPal order");
      const order = await response.json() as { id?: string };
      if (!order.id) throw new Error("Could not create PayPal order");
      paypalOrderId = order.id;
    }
    const { error } = await supabaseAdmin.from("guest_checkouts").insert({ token_hash: hash, amount_cents: cents, lines, shipping: data.shipping, paypal_order_id: paypalOrderId });
    if (error) throw new Error("Could not save checkout; please retry");
    if (paypalOrderId) return { orderId: null, paypalOrderId };
    const { data: orderId, error: finalError } = await supabaseAdmin.rpc("finalize_guest_checkout", { p_token_hash: hash });
    if (finalError || !orderId) throw new Error("Could not confirm order; please retry");
    return { orderId, paypalOrderId: null };
  });

export const captureGuestPayPalOrder = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ token: guestTokenSchema, paypalOrderId: z.string().regex(/^[A-Z0-9-]{5,40}$/i) }).parse(input))
  .handler(async ({ data }) => {
    const hash = await hashGuestToken(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: checkout, error } = await supabaseAdmin.from("guest_checkouts").select("amount_cents, shop_order_id, paypal_order_id").eq("token_hash", hash).eq("paypal_order_id", data.paypalOrderId).single();
    if (error || !checkout) throw new Error("Checkout not found");
    const cents = Number(checkout.amount_cents);
    if (checkout.shop_order_id) return { orderId: checkout.shop_order_id, amount: cents };
    const token = await paypalAccessToken(process.env["PAYPAL_CLIENT_ID"], process.env["PAYPAL_CLIENT_SECRET"]);
    const res = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders/${data.paypalOrderId}/capture`, {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "PayPal-Request-Id": `capture-${data.paypalOrderId}` },
    });
    let body = await res.json().catch(() => ({})) as PayPalOrderResponse;
    if (!res.ok) {
      const recovered = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders/${data.paypalOrderId}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!recovered.ok) throw new Error("Payment could not be verified; do not pay again");
      body = await recovered.json() as PayPalOrderResponse;
    }
    const captureId = verifyPayPalCapture(body, hash, cents);
    const { data: orderId, error: finalError } = await supabaseAdmin.rpc("finalize_guest_checkout", { p_token_hash: hash, p_capture_id: captureId });
    if (finalError || !orderId) throw new Error("Payment captured but confirmation is pending; do not pay again");
    return { orderId, amount: cents };
  });

export const getGuestOrder = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ token: guestTokenSchema }).parse(input))
  .handler(async ({ data }) => {
    const hash = await hashGuestToken(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: checkout } = await supabaseAdmin.from("guest_checkouts").select("shop_order_id").eq("token_hash", hash).single();
    if (!checkout?.shop_order_id) throw new Error("Order not found");
    const { data: order, error } = await supabaseAdmin.from("orders").select("id, status, total, payment_status, delivery_method, tracking_number, estimated_delivery, delivered_at, order_items(name, price, quantity)").eq("id", checkout.shop_order_id).single();
    if (error || !order) throw new Error("Order not found");
    return order;
  });
