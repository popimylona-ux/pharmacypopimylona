import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PAYPAL_API_BASE, PAYPAL_CLIENT_ID } from "@/lib/paypal-config";
import { verifyPayPalCapture, type PayPalOrderResponse } from "@/lib/paypal-verification";

// Sandbox API. The PayPal secret is read inside the handler only — it must
// never reach the browser bundle.

type CartLine = { id: string; quantity: number };
type Shipping = { full_name: string; phone: string; address: string; city: string; postal_code: string; notes: string };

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

export const createPayPalOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { items: CartLine[] }) => ({ items: validateItems(input?.items) }))
  .handler(async ({ data, context }) => {
    const { cents } = await priceCart(context.supabase, data.items);
    const token = await paypalAccessToken();
    const res = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [{ amount: { currency_code: "EUR", value: (cents / 100).toFixed(2) } }],
      }),
    });
    if (!res.ok) throw new Error("Could not create PayPal order");
    const order = (await res.json()) as { id?: string };
    if (!order.id) throw new Error("Could not create PayPal order");
    return { orderId: order.id };
  });

// Captures the approved PayPal order on the server, verifies the charged
// amount, and only then records the shop order.
export const capturePayPalOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { paypalOrderId: string; items: CartLine[]; shipping: Shipping }) => {
    if (typeof input?.paypalOrderId !== "string" || !/^[A-Z0-9-]{5,40}$/i.test(input.paypalOrderId)) throw new Error("Invalid order");
    const s = input.shipping;
    if (!s || !s.full_name?.trim() || !s.phone?.trim() || !s.address?.trim()) throw new Error("Missing shipping details");
    const clip = (v: unknown) => String(v ?? "").slice(0, 500);
    return {
      paypalOrderId: input.paypalOrderId,
      items: validateItems(input.items),
      shipping: { full_name: clip(s.full_name), phone: clip(s.phone), address: clip(s.address), city: clip(s.city), postal_code: clip(s.postal_code), notes: clip(s.notes) },
    };
  })
  .handler(async ({ data, context }) => {
    const { lines, cents } = await priceCart(context.supabase, data.items);
    const token = await paypalAccessToken();
    const res = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders/${data.paypalOrderId}/capture`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    });
    const body = (await res.json().catch(() => ({}))) as {
      status?: string;
      purchase_units?: { payments?: { captures?: { status?: string; amount?: { value?: string; currency_code?: string } }[] } }[];
    };
    const capture = body.purchase_units?.[0]?.payments?.captures?.[0];
    if (!res.ok || body.status !== "COMPLETED" || capture?.status !== "COMPLETED") {
      console.error("PayPal capture failed", res.status, body.status);
      throw new Error("Payment was not completed");
    }
    if (capture.amount?.currency_code !== "EUR" || Math.round(Number(capture.amount.value) * 100) !== cents)
      throw new Error("Payment amount mismatch");

    const { data: order, error } = await context.supabase
      .from("orders")
      .insert({ ...data.shipping, user_id: context.userId, total: cents / 100, payment_method: "paypal" })
      .select("id")
      .single();
    if (error || !order) throw new Error("Payment captured but the order could not be saved");
    const { error: e2 } = await context.supabase.from("order_items").insert(lines.map((l) => ({ ...l, order_id: order.id })));
    if (e2) throw new Error("Payment captured but the order items could not be saved");
    return { orderId: order.id, amount: cents };
  });
