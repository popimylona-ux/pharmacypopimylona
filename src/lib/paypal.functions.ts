import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Sandbox API. The PayPal secret is read inside the handler only — it must
// never reach the browser bundle.
const PAYPAL_API_BASE = "https://api-m.sandbox.paypal.com";

async function paypalAccessToken(clientId: string, secret: string): Promise<string> {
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

export const createPayPalOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { amount: number }) => {
    if (!input || !Number.isInteger(input.amount) || input.amount <= 0) throw new Error("Invalid amount");
    return input;
  })
  .handler(async ({ data }) => {
    const clientId = process.env["PAYPAL_CLIENT_ID"];
    const secret = process.env["PAYPAL_CLIENT_SECRET"];
    if (!clientId || !secret) throw new Error("PayPal is not configured");
    const token = await paypalAccessToken(clientId, secret);
    const res = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [{ amount: { currency_code: "EUR", value: (data.amount / 100).toFixed(2) } }],
      }),
    });
    if (!res.ok) throw new Error("Could not create PayPal order");
    const order = (await res.json()) as { id?: string };
    if (!order.id) throw new Error("Could not create PayPal order");
    return { orderId: order.id };
  });
