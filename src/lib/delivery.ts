import { z } from "zod";

export const DELIVERY_OPTIONS = [
  { key: "pharmacy_pickup", el: "Παραλαβή από το φαρμακείο", en: "Pharmacy pickup" },
  { key: "speedex", el: "Speedex", en: "Speedex" },
  { key: "geniki_taxydromiki", el: "Γενική Ταχυδρομική", en: "Geniki Taxydromiki" },
] as const;
export const deliveryMethodSchema = z.enum(["pharmacy_pickup", "speedex", "geniki_taxydromiki"]);
export type DeliveryMethod = z.infer<typeof deliveryMethodSchema>;
export function deliveryLabel(method: string | null, lang: "el" | "en") {
  const option = DELIVERY_OPTIONS.find((o) => o.key === method);
  return option ? option[lang] : (lang === "el" ? "Δεν έχει οριστεί" : "Not specified");
}
// Only official carrier sites; never accept an arbitrary tracking URL.
export function trackingWebsite(method: string | null): string | null {
  if (method === "speedex") return "https://www.speedex.gr/isapohi.asp";
  if (method === "geniki_taxydromiki") return "https://taxydromiki.com/";
  return null;
}
export const shipmentSchema = z.object({
  orderId: z.string().uuid(),
  status: z.enum(["pending", "confirmed", "shipped", "ready_for_pickup", "delivered", "cancelled"]),
  trackingNumber: z.string().trim().max(100),
});
export function validateShipment(method: string | null, status: string, tracking: string) {
  if (status === "ready_for_pickup" && method !== "pharmacy_pickup") throw new Error("Η παραλαβή αφορά μόνο παραγγελίες από το φαρμακείο.");
  if (status === "shipped" && (!trackingWebsite(method) || !tracking.trim())) throw new Error("Επιλέξτε μεταφορική και συμπληρώστε τον αριθμό αποστολής.");
}