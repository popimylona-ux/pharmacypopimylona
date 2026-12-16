import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApp } from "@/lib/app-state";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "Ο λογαριασμός μου — Φαρμακείο Πόπη Μυλωνά" },
      { name: "description", content: "Στοιχεία επικοινωνίας και διεύθυνση παράδοσης." },
      { property: "og:title", content: "Ο λογαριασμός μου" },
      { property: "og:description", content: "Στοιχεία επικοινωνίας και διεύθυνση παράδοσης." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Account,
});

function Account() {
  const { t, session } = useApp();
  const [f, setF] = useState({ full_name: "", phone: "", address: "", city: "", postal_code: "" });
  useEffect(() => {
    if (!session) return;
    supabase.from("profiles").select("*").eq("id", session.user.id).maybeSingle().then(({ data }) => {
      if (data) setF({ full_name: data.full_name ?? "", phone: data.phone ?? "", address: data.address ?? "", city: data.city ?? "", postal_code: data.postal_code ?? "" });
    });
  }, [session?.user.id]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    const { error } = await supabase.from("profiles").upsert({ id: session.user.id, ...f, updated_at: new Date().toISOString() });
    if (error) toast.error(error.message); else toast.success(t("Αποθηκεύτηκε", "Saved"));
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl">{t("Ο λογαριασμός μου", "My account")}</h1>
        <Button asChild variant="outline"><Link to="/orders">{t("Οι παραγγελίες μου", "My orders")}</Link></Button>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{session?.user.email ?? session?.user.phone}</p>
      <form onSubmit={save} className="mt-6 space-y-4 rounded-2xl border bg-card p-6">
        {([
          ["full_name", t("Ονοματεπώνυμο", "Full name")],
          ["phone", t("Τηλέφωνο", "Phone")],
          ["address", t("Διεύθυνση παράδοσης", "Delivery address")],
          ["city", t("Πόλη", "City")],
          ["postal_code", t("Τ.Κ.", "Postal code")],
        ] as const).map(([k, label]) => (
          <div key={k}><Label>{label}</Label><Input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>
        ))}
        <Button type="submit">{t("Αποθήκευση", "Save")}</Button>
      </form>
    </div>
  );
}
