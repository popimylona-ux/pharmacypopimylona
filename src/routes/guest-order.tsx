import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { CheckCircle2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useApp, euro, ORDER_STATUSES } from "@/lib/app-state";
import { GUEST_ORDER_KEY, guestTokenSchema } from "@/lib/guest-checkout";
import { getGuestOrder } from "@/lib/paypal.functions";
import { deliveryLabel, trackingWebsite } from "@/lib/delivery";

export const Route = createFileRoute("/guest-order")({
  head: () => ({ meta: [
    { title: "Παραγγελία επισκέπτη — Φαρμακείο Πόπη Μυλωνά" },
    { name: "description", content: "Επιβεβαίωση και παρακολούθηση της παραγγελίας σας στο Φαρμακείο Πόπη Μυλωνά." },
    { property: "og:title", content: "Παραγγελία επισκέπτη — Φαρμακείο Πόπη Μυλωνά" },
    { property: "og:description", content: "Επιβεβαίωση και παρακολούθηση παραγγελίας." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: GuestOrder,
});

function GuestOrder() {
  const { t, lang } = useApp();
  const load = useServerFn(getGuestOrder);
  const [order, setOrder] = useState<Awaited<ReturnType<typeof getGuestOrder>> | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const parsed = guestTokenSchema.safeParse(localStorage.getItem(GUEST_ORDER_KEY));
    if (!parsed.success) { setError(true); return; }
    let active = true;
    load({ data: { token: parsed.data } }).then((value) => { if (active) setOrder(value); }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [load]);
  const website = order ? trackingWebsite(order.delivery_method) : null;
  return <main className="mx-auto max-w-xl space-y-6 px-4 py-12">
    {!order ? <p role="status">{error ? t("Δεν βρέθηκε επιβεβαιωμένη παραγγελία σε αυτή τη συσκευή.", "No confirmed order found on this device.") : t("Φόρτωση παραγγελίας…", "Loading order…")}</p> : <>
      <CheckCircle2 className="size-10 text-primary" />
      <h1 className="text-3xl">{t("Η παραγγελία καταχωρήθηκε", "Order placed")}</h1>
      <p className="break-all text-sm text-muted-foreground">#{order.id}</p>
      <div className="space-y-3 border-y py-4">
        <p>{ORDER_STATUSES.find((s) => s.key === order.status)?.[lang] ?? order.status}</p>
        <p>{deliveryLabel(order.delivery_method, lang)}</p>
        <p>{order.payment_status === "paid" ? t("Πληρώθηκε", "Paid") : t("Πληρωμή κατά την παραλαβή", "Pay on delivery")}</p>
        <ul className="space-y-2">{order.order_items.map((line, i) => <li key={i} className="flex justify-between gap-3"><span>{line.quantity}× {line.name}</span><span className="shrink-0">{euro(Number(line.price) * line.quantity)}</span></li>)}</ul>
        <div className="flex justify-between font-semibold"><span>{t("Σύνολο", "Total")}</span><span>{euro(Number(order.total))}</span></div>
      </div>
      {order.estimated_delivery && <p>{t("Εκτιμώμενη παράδοση", "Estimated delivery")}: {order.estimated_delivery}</p>}
      {order.tracking_number && <p className="break-all">Voucher: {order.tracking_number}</p>}
      {website && order.tracking_number && <Button asChild variant="outline"><a href={website} target="_blank" rel="noopener noreferrer"><ExternalLink />{t("Παρακολούθηση δέματος", "Track shipment")}</a></Button>}
    </>}
    <div className="flex flex-wrap gap-3"><Button asChild><Link to="/">{t("Συνέχεια αγορών", "Continue shopping")}</Link></Button><Button asChild variant="outline"><Link to="/cart">{t("Καλάθι", "Cart")}</Link></Button></div>
  </main>;
}