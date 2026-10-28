import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, XCircle, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useApp, euro } from "@/lib/app-state";
import { readEveryPayResult } from "@/lib/everypay";
import { readPayPalResult } from "@/lib/paypal";

type StoredResult = { status: string; amount: number; source: "everypay" | "paypal" } | null;

export function PaymentResult({ success }: { success: boolean }) {
  const { t } = useApp();
  const [result, setResult] = useState<StoredResult>(null);
  useEffect(() => {
    const everypay = readEveryPayResult();
    if (everypay) {
      setResult({ status: everypay.status, amount: everypay.amount, source: "everypay" });
      return;
    }
    const paypal = readPayPalResult();
    if (paypal) setResult({ status: paypal.status, amount: paypal.amount, source: "paypal" });
  }, []);
  const captured = success && result?.source === "paypal" && result.status === "captured";
  const authorized = captured || (success && result?.source === "everypay" && result.status === "authorized");
  const Icon = authorized ? CheckCircle2 : XCircle;
  const approvedCopy =
    result?.source === "paypal"
      ? t(
          "Η πληρωμή PayPal ολοκληρώθηκε και η παραγγελία σας καταχωρήθηκε.",
          "Your PayPal payment is complete and your order has been placed.",
        )
      : t(
          "Η δοκιμαστική έγκριση EveryPay ελήφθη. Δεν έχει γίνει χρέωση ή καταχώρηση παραγγελίας.",
          "EveryPay test authorization was received. No charge has been made and no order has been placed.",
        );
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <Icon className={`mx-auto size-12 ${authorized ? "text-primary" : "text-muted-foreground"}`} />
      <h1 className="mt-5 text-3xl">{captured ? t("Η πληρωμή ολοκληρώθηκε", "Payment complete") : authorized ? t("Η έγκριση ελήφθη", "Authorization received") : success ? t("Δεν υπάρχει επιβεβαιωμένη πληρωμή", "No confirmed payment") : t("Η πληρωμή δεν ολοκληρώθηκε", "Payment not completed")}</h1>
      <p className="mt-4 text-muted-foreground">{authorized ? approvedCopy : t("Δεν επιβεβαιώθηκε η ολοκλήρωση. Αν εγκρίνατε πληρωμή στο PayPal, ελέγξτε πρώτα τις παραγγελίες σας και το PayPal πριν πληρώσετε ξανά.", "Completion could not be confirmed. If you approved a PayPal payment, check your orders and PayPal before paying again.")}</p>
      {result && <div className="mt-6 border-y py-4"><span className="text-sm text-muted-foreground">{t("Σύνολο", "Total")}</span><div className="mt-1 text-2xl font-semibold">{euro(result.amount / 100)}</div></div>}
      <Button asChild className="mt-8"><Link to={captured ? "/orders" : "/cart"}><ArrowLeft />{captured ? t("Οι παραγγελίες μου", "My orders") : t("Επιστροφή στο καλάθι", "Back to cart")}</Link></Button>
    </div>
  );
}
