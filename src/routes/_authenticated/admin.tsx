import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Pencil, Trash2, Plus, Upload, LoaderCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApp, euro, CATEGORIES, ORDER_STATUSES } from "@/lib/app-state";
import { productsQuery, type Product } from "@/lib/products";
import { uploadProductImage, removeUploadedProductImage } from "@/lib/product-images";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Διαχείριση — Φαρμακείο Πόπη Μυλωνά" },
      { name: "description", content: "Διαχείριση προϊόντων και παραγγελιών." },
      { property: "og:title", content: "Διαχείριση" },
      { property: "og:description", content: "Διαχείριση προϊόντων και παραγγελιών." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Admin,
});

const empty: Omit<Product, "id"> = { name: "", name_el: "", category: "Medication", price: 0, description: "", description_el: "", image: "", requires_prescription: false, stock: 0 };

function Admin() {
  const { isAdmin, authReady, t } = useApp();
  if (!authReady) return null;
  if (!isAdmin)
    return <div className="p-16 text-center">{t("Δεν έχετε πρόσβαση.", "No access.")} <Link to="/" className="text-primary underline">{t("Αρχική", "Home")}</Link></div>;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl">{t("Διαχείριση", "Admin")}</h1>
      <Tabs defaultValue="orders" className="mt-6">
        <TabsList><TabsTrigger value="orders">{t("Παραγγελίες", "Orders")}</TabsTrigger><TabsTrigger value="products">{t("Προϊόντα", "Products")}</TabsTrigger></TabsList>
        <TabsContent value="orders"><OrdersAdmin /></TabsContent>
        <TabsContent value="products"><ProductsAdmin /></TabsContent>
      </Tabs>
    </div>
  );
}

function OrdersAdmin() {
  const { lang, t } = useApp();
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["admin-orders"],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("*, order_items(*)").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const revenue = data?.filter((o) => o.status !== "cancelled").reduce((s, o) => s + Number(o.total), 0) ?? 0;
  const pending = data?.filter((o) => o.status === "pending").length ?? 0;

  async function setStatus(id: string, status: string) {
    const { error } = await supabase.from("orders").update({ status }).eq("id", id);
    if (error) return void toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["admin-orders"] });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label={t("Παραγγελίες", "Orders")} value={String(data?.length ?? 0)} />
        <Stat label={t("Σε αναμονή", "Pending")} value={String(pending)} />
        <Stat label={t("Έσοδα", "Revenue")} value={euro(revenue)} />
      </div>
      {data?.map((o) => (
        <div key={o.id} className="rounded-2xl border bg-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="font-semibold">{o.full_name} · {o.phone}</div>
              <div className="text-sm text-muted-foreground">{o.address}{o.city ? `, ${o.city}` : ""} {o.postal_code}</div>
              <div className="text-xs text-muted-foreground">#{o.id.slice(0, 8)} · {new Date(o.created_at).toLocaleString("el-GR")}</div>
            </div>
            <div className="flex flex-col gap-2">
              <Select value={o.status} onValueChange={(v) => setStatus(o.id, v)}>
                <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                <SelectContent>{ORDER_STATUSES.map((s) => <SelectItem key={s.key} value={s.key}>{lang === "el" ? s.el : s.en}</SelectItem>)}</SelectContent>
              </Select>
              <Label className="text-xs text-muted-foreground">{t("Εκτιμώμενη παράδοση", "Estimated delivery")}</Label>
              <Input type="date" className="w-44" defaultValue={o.estimated_delivery ?? ""} onChange={async (e) => {
                const { error } = await supabase.from("orders").update({ estimated_delivery: e.target.value || null }).eq("id", o.id);
                if (error) toast.error(error.message); else { toast.success(t("Αποθηκεύτηκε", "Saved")); qc.invalidateQueries({ queryKey: ["admin-orders"] }); }
              }} />
            </div>
          </div>
          <ul className="mt-3 text-sm">{o.order_items.map((i) => <li key={i.id}>{i.quantity}× {i.name} — {euro(Number(i.price) * i.quantity)}</li>)}</ul>
          {o.notes && <p className="mt-2 text-sm italic text-muted-foreground">“{o.notes}”</p>}
          <div className="mt-2 text-right font-semibold text-primary">{euro(Number(o.total))}</div>
        </div>
      ))}
      {data?.length === 0 && <p className="text-muted-foreground">{t("Καμία παραγγελία.", "No orders.")}</p>}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl bg-secondary p-5"><div className="text-sm text-muted-foreground">{label}</div><div className="font-serif text-3xl">{value}</div></div>;
}

function ProductsAdmin() {
  const { t } = useApp();
  const qc = useQueryClient();
  const { data } = useQuery(productsQuery);
  const [editing, setEditing] = useState<(Omit<Product, "id"> & { id?: string }) | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!photo) { setPreview(null); return; }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  function openProduct(product: Omit<Product, "id"> & { id?: string }) {
    setPhoto(null);
    setEditing(product);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!editing || saving) return;
    setSaving(true);
    let uploaded: string | null = null;
    try {
      const { id, image_source, ...rest } = editing;
      if (photo) uploaded = await uploadProductImage(photo);
      const payload = { ...rest, image: uploaded ?? image_source ?? rest.image, price: Number(rest.price), stock: Number(rest.stock) };
      const { error } = id ? await supabase.from("products").update(payload).eq("id", id) : await supabase.from("products").insert(payload);
      if (error) throw error;
      toast.success(t("Αποθηκεύτηκε", "Saved"));
      setEditing(null);
      setPhoto(null);
      await qc.invalidateQueries({ queryKey: ["products"] });
      if (id) await qc.invalidateQueries({ queryKey: ["product", id] });
    } catch (error) {
      if (uploaded) await removeUploadedProductImage(uploaded);
      toast.error(error instanceof Error ? error.message : t("Δεν αποθηκεύτηκε. Δοκιμάστε ξανά.", "Could not save. Try again."));
    } finally { setSaving(false); }
  }
  async function remove(id: string) {
    if (!confirm(t("Διαγραφή προϊόντος;", "Delete product?"))) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) return void toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["products"] });
  }

  return (
    <div>
      <Button onClick={() => openProduct({ ...empty })}><Plus /> {t("Νέο προϊόν", "New product")}</Button>
      <div className="mt-4 divide-y rounded-2xl border bg-card">
        {data?.map((p) => (
          <div key={p.id} className="flex items-center gap-4 p-3">
            {p.image && <img src={p.image} alt="" className="size-12 rounded-lg object-cover" />}
            <div className="flex-1"><div className="font-semibold">{p.name_el}</div><div className="text-xs text-muted-foreground">{p.category} · {t("Απόθεμα", "Stock")}: {p.stock}</div></div>
            <div className="w-20 text-right">{euro(p.price)}</div>
            <Button variant="ghost" size="icon" aria-label={t("Επεξεργασία", "Edit")} onClick={() => openProduct({ ...p, image: p.image ?? "" })}><Pencil /></Button>
            <Button variant="ghost" size="icon" onClick={() => remove(p.id)}><Trash2 /></Button>
          </div>
        ))}
      </div>
      <Dialog open={!!editing} onOpenChange={(o) => { if (!o && !saving) { setEditing(null); setPhoto(null); } }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing?.id ? t("Επεξεργασία", "Edit") : t("Νέο προϊόν", "New product")}</DialogTitle></DialogHeader>
          {editing && (
            <form onSubmit={save} className="space-y-3">
              <div><Label>Όνομα (ΕΛ)</Label><Input required value={editing.name_el} onChange={(e) => setEditing({ ...editing, name_el: e.target.value })} /></div>
              <div><Label>Name (EN)</Label><Input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>{t("Τιμή €", "Price €")}</Label><Input type="number" step="0.01" min="0" value={editing.price} onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })} /></div>
                <div><Label>{t("Απόθεμα", "Stock")}</Label><Input type="number" min="0" value={editing.stock} onChange={(e) => setEditing({ ...editing, stock: Number(e.target.value) })} /></div>
              </div>
              <div><Label>{t("Κατηγορία", "Category")}</Label>
                <Select value={editing.category} onValueChange={(v) => setEditing({ ...editing, category: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c.key} value={c.key}>{c.el}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="product-photo">{t("Φωτογραφία προϊόντος", "Product photo")}</Label>
                {(preview || editing.image) && <img src={preview ?? editing.image ?? ""} alt={editing.name_el} className="h-40 w-full rounded-lg border bg-background object-contain" />}
                <Input ref={fileInput} id="product-photo" type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" disabled={saving} onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
                <Button type="button" variant="outline" disabled={saving} onClick={() => fileInput.current?.click()}><Upload /> {t("Επιλογή από αρχείο", "Choose from file")}</Button>
                {photo && <p className="break-all text-sm text-muted-foreground">{photo.name}</p>}
              </div>
              <div><Label>Περιγραφή (ΕΛ)</Label><Textarea value={editing.description_el} onChange={(e) => setEditing({ ...editing, description_el: e.target.value })} /></div>
              <div><Label>Description (EN)</Label><Textarea value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></div>
              <div className="flex items-center gap-2"><Switch checked={editing.requires_prescription} onCheckedChange={(v) => setEditing({ ...editing, requires_prescription: v })} /><Label>{t("Απαιτεί συνταγή", "Requires prescription")}</Label></div>
              <Button type="submit" className="w-full" disabled={saving}>{saving && <LoaderCircle className="animate-spin motion-reduce:animate-none" />}{saving ? t("Αποθήκευση…", "Saving…") : t("Αποθήκευση", "Save")}</Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
