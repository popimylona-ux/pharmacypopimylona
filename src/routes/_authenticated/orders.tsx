import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { useApp, euro, ORDER_STATUSES } from "@/lib/app-state";
import { deliveryLabel, trackingWebsite } from "@/lib/delivery";

export const Route = createFileRoute("/_authenticated/orders")({
  head: () => ({
    meta: [
      { title: "Οι παραγγελίες μου — Φαρμακείο Πόπη Μυλωνά" },
      { name: "description", content: "Ιστορικό και κατάσταση παραγγελιών." },
      { property: "og:title", content: "Οι παραγγελίες μου" },
      { property: "og:description", content: "Ιστορικό και κατάσταση παραγγελιών." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Orders,
});

function Orders() {
  const { t, lang, session } = useApp();
  const { data, isLoading } = useQuery({
    queryKey: ["my-orders", session?.user.id],
    enabled: !!session,
    queryFn: async () => {
      if (!session) return [];
      const { data, error } = await supabase.from("orders").select("*, order_items(*)").eq("user_id", session.user.id).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const fmt = (d: string) => new Date(d).toLocaleDateString(lang === "el" ? "el-GR" : "en-GB", { weekday: "short", day: "numeric", month: "long" });
  function Tracking({ status, method }: { status: string; method: string | null }) {
    if (status === "cancelled") return <p className="mt-4 text-sm font-medium text-destructive">{t("Η παραγγελία ακυρώθηκε", "Order cancelled")}</p>;
    const steps = ORDER_STATUSES.filter((s) => s.key !== "cancelled" && (method === "pharmacy_pickup" ? s.key !== "shipped" : s.key !== "ready_for_pickup"));
    const idx = steps.findIndex((s) => s.key === status);
    return (
      <ol className="mt-4 grid grid-cols-4 gap-1">
        {steps.map((s, i) => (
          <li key={s.key} className="text-center text-xs">
            <div className={`mx-auto mb-1 h-2 rounded-full ${i <= idx ? "bg-primary" : "bg-muted"}`} />
            <span className={i <= idx ? "font-medium text-foreground" : "text-muted-foreground"}>{lang === "el" ? s.el : s.en}</span>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl">{t("Οι παραγγελίες μου", "My orders")}</h1>
      {isLoading && <p className="mt-6 text-muted-foreground">…</p>}
      {data?.length === 0 && <p className="mt-6 text-muted-foreground">{t("Δεν έχετε παραγγελίες ακόμα.", "No orders yet.")}</p>}
      <div className="mt-6 space-y-4">
        {data?.map((o) => {
          const st = ORDER_STATUSES.find((s) => s.key === o.status);
          return (
            <div key={o.id} className="rounded-2xl border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm text-muted-foreground">#{o.id.slice(0, 8)} · {new Date(o.created_at).toLocaleString(lang === "el" ? "el-GR" : "en-GB")}</div>
                <Badge variant="secondary">{st ? (lang === "el" ? st.el : st.en) : o.status}</Badge>
              </div>
              <Tracking status={o.status} method={o.delivery_method} />
              <div className="mt-4 space-y-1 text-sm">
                <p className="font-medium">{deliveryLabel(o.delivery_method, lang)}</p>
                {o.tracking_number && <p className="break-all">{t("Αριθμός αποστολής", "Tracking number")}: <strong>{o.tracking_number}</strong></p>}
                {o.tracking_number && trackingWebsite(o.delivery_method) && <a href={trackingWebsite(o.delivery_method) ?? undefined} target="_blank" rel="noopener noreferrer" className="inline-block text-primary underline">{t("Παρακολούθηση αποστολής", "Track shipment")}</a>}
              </div>
              <div className="mt-4 grid gap-2 rounded-xl bg-muted/50 p-3 text-sm sm:grid-cols-2">
                <div><div className="text-xs text-muted-foreground">{t("Εκτιμώμενη άφιξη", "Estimated arrival")}</div><div className="font-medium">{o.estimated_delivery ? fmt(o.estimated_delivery) : t("Θα ενημερωθείτε σύντομα", "To be confirmed")}</div></div>
                <div><div className="text-xs text-muted-foreground">{t("Ημερομηνία παράδοσης", "Delivery date")}</div><div className="font-medium">{o.delivered_at ? fmt(o.delivered_at) : "—"}</div></div>
              </div>
              <ul className="mt-3 space-y-1 text-sm">
                {o.order_items.map((i) => <li key={i.id} className="flex justify-between"><span>{i.quantity}× {i.name}</span><span>{euro(Number(i.price) * i.quantity)}</span></li>)}
              </ul>
              <div className="mt-3 flex justify-between border-t pt-3 font-semibold"><span>{t("Σύνολο", "Total")}</span><span className="text-primary">{euro(Number(o.total))}</span></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
