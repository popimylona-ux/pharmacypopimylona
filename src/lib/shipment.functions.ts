import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { shipmentSchema, validateShipment } from "@/lib/delivery";

export const saveShipment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => shipmentSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || !admin) throw new Error("Forbidden");
    const { data: order, error } = await context.supabase.from("orders").select("delivery_method").eq("id", data.orderId).single();
    if (error || !order) throw new Error("Order not found");
    validateShipment(order.delivery_method, data.status, data.trackingNumber);
    const { error: saveError } = await context.supabase.from("orders").update({ status: data.status, tracking_number: order.delivery_method === "pharmacy_pickup" ? null : data.trackingNumber || null }).eq("id", data.orderId);
    if (saveError) throw saveError;
    // Sending is deliberately not enabled until the owner connects email/SMS.
    return { saved: true };
  });