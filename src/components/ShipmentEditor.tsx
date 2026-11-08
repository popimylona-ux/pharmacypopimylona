import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApp, ORDER_STATUSES } from "@/lib/app-state";
import { deliveryLabel, trackingWebsite, shipmentSchema, validateShipment } from "@/lib/delivery";
import { saveShipment } from "@/lib/shipment.functions";
import type { Tables } from "@/integrations/supabase/types";

export function ShipmentEditor({ order }: { order: Tables<"orders"> }) {
  const { t, lang } = useApp();
  const qc = useQueryClient();
  const save = useServerFn(saveShipment);
  const [status, setStatus] = useState(order.status);
  const [tracking, setTracking] = useState(order.tracking_number ?? "");
  const [busy, setBusy] = useState(false);
  const website = trackingWebsite(order.delivery_method);
  async function submit() {
    setBusy(true);
    try {
      const data = shipmentSchema.parse({ orderId: order.id, status, trackingNumber: tracking });
      validateShipment(order.delivery_method, status, tracking);
      await save({ data });
      await Promise.all([qc.invalidateQueries({ queryKey: ["admin-orders"] }), qc.invalidateQueries({ queryKey: ["my-orders"] })]);
      toast.success(t("Αποθηκεύτηκε", "Saved"));
    } catch (e) { toast.error(e instanceof Error ? e.message : t("Δεν αποθηκεύτηκε", "Could not save")); }
    finally { setBusy(false); }
  }
  return <div className="space-y-2">
    <p className="text-sm font-medium">{deliveryLabel(order.delivery_method, lang)}</p>
    <Select value={status} onValueChange={setStatus} disabled={busy}>
      <SelectTrigger className="w-full sm:w-56" aria-label={t("Κατάσταση παραγγελίας", "Order status")}><SelectValue /></SelectTrigger>
      <SelectContent>{ORDER_STATUSES.filter((s) => s.key !== "ready_for_pickup" || order.delivery_method === "pharmacy_pickup").filter((s) => s.key !== "shipped" || !!website).map((s) => <SelectItem key={s.key} value={s.key}>{s[lang]}</SelectItem>)}</SelectContent>
    </Select>
    {website && <><Label htmlFor={`tracking-${order.id}`}>{t("Αριθμός αποστολής / Voucher", "Tracking number / Voucher")}</Label><Input id={`tracking-${order.id}`} maxLength={100} value={tracking} onChange={(e) => setTracking(e.target.value)} disabled={busy} /><a href={website} target="_blank" rel="noopener noreferrer" className="block text-sm text-primary underline">{t("Ιστοσελίδα παρακολούθησης", "Tracking website")}</a></>}
    <Button type="button" variant="outline" onClick={submit} disabled={busy}>{busy ? t("Αποθήκευση…", "Saving…") : t("Αποθήκευση αποστολής", "Save shipment")}</Button>
  </div>;
}