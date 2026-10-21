import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { useApp, euro, ORDER_STATUSES } from "@/lib/app-state";

export const Route = createFileRoute("/_authenticated/orders")({
  head: () => ({
    meta: [
      { title: "Οι παραγγελίες μου — Φαρμακείο Πόπη Μυλωνά" },
      { name: "description", content: "Ιστορικό και κατάσταση παραγγελιών." },
      { property: "og:title", content: "Οι παραγγελίες μου" },
      { property: "og:description", content: "Ιστορικό και κατάσταση παραγγελιών." },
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
      const { data, error } = await supabase.from("orders").select("*, order_items(*)").eq("user_id", session!.user.id).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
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
