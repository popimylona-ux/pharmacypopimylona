import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { PayPalPayment } from "@/components/PayPalPayment";
import { useApp, euro } from "@/lib/app-state";
import { DELIVERY_OPTIONS, deliveryMethodSchema } from "@/lib/delivery";
import { GUEST_ORDER_KEY, newGuestToken } from "@/lib/guest-checkout";
import { placeGuestOrder } from "@/lib/paypal.functions";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "Καλάθι — Φαρμακείο Πόπη Μυλωνά" },
      { name: "description", content: "Το καλάθι αγορών σας και ολοκλήρωση παραγγελίας." },
      { property: "og:title", content: "Καλάθι — Φαρμακείο Πόπη Μυλωνά" },
      { property: "og:description", content: "Ολοκληρώστε την παραγγελία σας." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const { t, lang, cart, setQty, clearCart, session } = useApp();
  const navigate = useNavigate();
  const total = cart.reduce((s, c) => s + c.price * c.quantity, 0);
  const [form, setForm] = useState({ full_name: "", phone: "", email: "", address: "", city: "", postal_code: "", notes: "", delivery_method: "pharmacy_pickup" });
  const submitGuest = useServerFn(placeGuestOrder);
  const [guestToken, setGuestToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"cash_on_delivery" | "paypal">("cash_on_delivery");
  const [paypalStarted, setPaypalStarted] = useState(false);

  useEffect(() => {
    if (!session) return;
    supabase.from("profiles").select("*").eq("id", session.user.id).maybeSingle().then(({ data }) => {
      if (data) setForm((f) => ({ ...f, full_name: data.full_name ?? "", phone: data.phone ?? "", address: data.address ?? "", city: data.city ?? "", postal_code: data.postal_code ?? "" }));
    });
  }, [session?.user.id]);

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!deliveryMethodSchema.safeParse(form.delivery_method).success) return;
    const token = guestToken || newGuestToken();
    if (!session) setGuestToken(token);
    if (paymentMethod === "paypal") { setPaypalStarted(true); return; }
    setBusy(true);
    if (!session) {
      try {
        const result = await submitGuest({ data: { token, items: cart.map((c) => ({ id: c.id, quantity: c.quantity })), shipping: form, payment: "cash_on_delivery" } });
        if (!result.orderId) throw new Error("Could not confirm order");
        localStorage.setItem(GUEST_ORDER_KEY, token);
        clearCart();
        toast.success(t("Η παραγγελία καταχωρήθηκε!", "Order placed!"));
        await navigate({ to: "/guest-order" });
      } catch {
        toast.error(t("Η παραγγελία δεν επιβεβαιώθηκε. Δοκιμάστε ξανά.", "Order could not be confirmed. Please retry."));
      } finally { setBusy(false); }
      return;
    }
    const { data: order, error } = await supabase
      .from("orders")
      .insert({ full_name: form.full_name, phone: form.phone, address: form.address, city: form.city, postal_code: form.postal_code, notes: form.notes, delivery_method: form.delivery_method, user_id: session.user.id, total, payment_method: "cash_on_delivery" })
      .select("id")
      .single();
    if (error || !order) { setBusy(false); return void toast.error(error?.message ?? "Error"); }
    const { error: e2 } = await supabase.from("order_items").insert(
      cart.map((c) => ({ order_id: order.id, product_id: c.id, name: c.name_el, price: c.price, quantity: c.quantity })),
    );
    setBusy(false);
    if (e2) return void toast.error(e2.message);
    await supabase.from("profiles").update({ full_name: form.full_name, phone: form.phone, address: form.address, city: form.city, postal_code: form.postal_code }).eq("id", session.user.id);
    clearCart();
    toast.success(t("Η παραγγελία καταχωρήθηκε!", "Order placed!"));
    navigate({ to: "/orders" });
  }

  if (cart.length === 0)
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-3xl">{t("Το καλάθι είναι άδειο", "Your cart is empty")}</h1>
        <Button asChild className="mt-6"><Link to="/">{t("Συνέχεια αγορών", "Continue shopping")}</Link></Button>
      </div>
    );

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 lg:grid-cols-[1fr_400px]">
      <div>
        <h1 className="text-3xl">{t("Καλάθι", "Cart")}</h1>
        <ul className="mt-6 divide-y rounded-2xl border bg-card">
          {cart.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 p-4 sm:flex-nowrap sm:gap-4">
              {c.image && <img src={c.image} alt="" className="size-16 shrink-0 rounded-xl object-cover" />}
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{lang === "el" ? c.name_el : c.name}</div>
                <div className="text-sm text-muted-foreground">{euro(c.price)}</div>
              </div>
              <Input type="number" min={1} className="w-20" value={c.quantity} onChange={(e) => setQty(c.id, Number(e.target.value))} />
              <div className="w-20 text-right font-semibold">{euro(c.price * c.quantity)}</div>
              <Button variant="ghost" size="icon" onClick={() => setQty(c.id, 0)}><Trash2 /></Button>
            </li>
          ))}
        </ul>
      </div>
      <div className="h-fit rounded-2xl border bg-card p-6 shadow-soft">
        <div className="flex justify-between text-lg"><span>{t("Σύνολο", "Total")}</span><span className="font-serif text-2xl text-primary">{euro(total)}</span></div>
        {!session && <div className="mt-6 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg">{t("Παραγγελία ως επισκέπτης", "Guest checkout")}</h2><Link to="/auth" className="text-sm text-primary underline">{t("Σύνδεση", "Sign in")}</Link></div>}
          <form onSubmit={placeOrder} className="mt-6 space-y-3">
            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold">{t("Τρόπος παράδοσης", "Delivery method")}</legend>
              <RadioGroup value={form.delivery_method} onValueChange={(value) => { const parsed = deliveryMethodSchema.safeParse(value); if (parsed.success) { setForm({ ...form, delivery_method: parsed.data }); setPaypalStarted(false); } }}>
                {DELIVERY_OPTIONS.map((o) => <div key={o.key} className="flex items-center gap-2"><RadioGroupItem id={`delivery-${o.key}`} value={o.key} /><Label htmlFor={`delivery-${o.key}`}>{o[lang]}</Label></div>)}
              </RadioGroup>
            </fieldset>
            {!session && <div><Label htmlFor="checkout-email">Email</Label><Input id="checkout-email" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>}
            {([
              ["full_name", t("Ονοματεπώνυμο", "Full name")],
              ["phone", t("Τηλέφωνο", "Phone")],
              ["address", t("Διεύθυνση", "Address")],
              ["city", t("Πόλη", "City")],
              ["postal_code", t("Τ.Κ.", "Postal code")],
            ] as const).map(([k, label]) => (
              <div key={k}><Label htmlFor={`checkout-${k}`}>{label}</Label><Input id={`checkout-${k}`} required={k === "full_name" || k === "phone" || (k === "address" && form.delivery_method !== "pharmacy_pickup")} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></div>
            ))}
            <div><Label>{t("Σημειώσεις", "Notes")}</Label><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            <fieldset className="space-y-3 border-t pt-4">
              <legend className="text-sm font-semibold">{t("Τρόπος πληρωμής", "Payment method")}</legend>
              <RadioGroup value={paymentMethod} onValueChange={(value) => { if (value === "cash_on_delivery" || value === "paypal") { setPaymentMethod(value); setPaypalStarted(false); } }}>
                <div className="flex items-center gap-2"><RadioGroupItem value="cash_on_delivery" id="payment-cash" /><Label htmlFor="payment-cash">{t("Αντικαταβολή", "Pay on delivery")}</Label></div>
                <div className="flex items-center gap-2"><RadioGroupItem value="paypal" id="payment-paypal" /><Label htmlFor="payment-paypal">{t("Κάρτα ή PayPal", "Card or PayPal")}</Label></div>
              </RadioGroup>
            </fieldset>
            {paymentMethod === "paypal" && paypalStarted ? (
              <PayPalPayment total={total} items={cart.map((c) => ({ id: c.id, quantity: c.quantity }))} shipping={form} guestToken={!session ? guestToken : undefined} onPaid={clearCart} />
            ) : (
              <Button type="submit" className="w-full" size="lg" disabled={busy}>{paymentMethod === "paypal" ? t("Πληρωμή με κάρτα", "Pay by card") : t("Ολοκλήρωση παραγγελίας", "Place order")}</Button>
            )}
          </form>
      </div>
    </div>
  );
}
