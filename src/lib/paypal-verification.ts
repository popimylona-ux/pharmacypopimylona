export type PayPalOrderResponse = {
  id?: string;
  status?: string;
  purchase_units?: { custom_id?: string; payments?: { captures?: { id?: string; status?: string; amount?: { value?: string; currency_code?: string } }[] } }[];
};

export function verifyPayPalCapture(body: PayPalOrderResponse, userId: string, cents: number): string {
  const units = body.purchase_units;
  const unit = units?.[0];
  const captures = unit?.payments?.captures;
  const capture = captures?.[0];
  if (body.status !== "COMPLETED" || units?.length !== 1 || unit?.custom_id !== userId || captures?.length !== 1 || capture?.status !== "COMPLETED" || !capture.id)
    throw new Error("Payment was not completed for this checkout");
  if (capture.amount?.currency_code !== "EUR" || !capture.amount.value || !/^\d+\.\d{2}$/.test(capture.amount.value) || Math.round(Number(capture.amount.value) * 100) !== cents)
    throw new Error("Payment amount mismatch");
  return capture.id;
}