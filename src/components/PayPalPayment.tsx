import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AlertCircle, LoaderCircle } from "lucide-react";
import { useApp, euro } from "@/lib/app-state";
import { Button } from "@/components/ui/button";
import { PAYPAL_RESULT_KEY, loadPayPal, paypalSdkUrl } from "@/lib/paypal";
import { createPayPalOrder, capturePayPalOrder } from "@/lib/paypal.functions";
import { PAYPAL_CLIENT_ID } from "@/lib/paypal-config";

// Official wallet/card buttons; approval calls authenticated capture and
// atomic order finalization before clearing the cart or showing success.
type Shipping = { full_name: string; phone: string; address: string; city: string; postal_code: string; notes: string };

export function PayPalPayment({
  total,
  items = [],
  shipping,
  onPaid,
  funding = "paypal",
}: {
  total: number;
  items?: { id: string; quantity: number }[];
  shipping?: Shipping;
  onPaid?: () => void;
  funding?: "paypal" | "card";
}) {
  const { t } = useApp();
  const navigate = useNavigate();
  const createOrder = useServerFn(createPayPalOrder);
  const captureOrder = useServerFn(capturePayPalOrder);
  const [state, setState] = useState<"loading" | "ready" | "unconfigured" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<"cancelled" | "create" | "credentials" | "error" | "pending" | null>(null);
  const capturePending = useRef(false);
  const container = useRef<HTMLDivElement>(null);
  const clientId = PAYPAL_CLIENT_ID;
  const latest = useRef({ items, shipping, onPaid });
  latest.current = { items, shipping, onPaid };

  useEffect(() => {
    let active = true;
    const element = container.current;
    setState("loading");
    if (!clientId) {
      setState("unconfigured");
      return;
    }
    loadPayPal(paypalSdkUrl(clientId))
      .then((paypal) => {
        if (!active) return;
        if (!paypal?.Buttons) {
          setState("error");
          return;
        }
        const fundingSource = funding === "card" ? paypal.FUNDING?.CARD : paypal.FUNDING?.PAYPAL;
        const buttons = paypal.Buttons({
          ...(fundingSource ? { fundingSource } : {}),
          createOrder: async () => {
            setNotice(null);
            try {
              const current = latest.current;
              if (!current.shipping) throw new Error("Missing shipping details");
              const { orderId } = await createOrder({ data: { items: current.items, shipping: current.shipping } });
              return orderId;
            } catch (error) {
              const message = error instanceof Error ? error.message : "";
              setNotice(message === "PayPal Live credentials must be updated" || message === "PayPal authentication failed" || message === "PayPal is not configured" ? "credentials" : "create");
              throw error;
            }
          },
          onApprove: async (approval?: { orderID?: string }) => {
            try {
              if (!approval?.orderID) throw new Error("missing");
              const result = await captureOrder({ data: { paypalOrderId: approval.orderID } });
              sessionStorage.setItem(PAYPAL_RESULT_KEY, JSON.stringify({ status: "captured", amount: result.amount, orderId: result.orderId }));
              latest.current.onPaid?.();
            } catch {
              capturePending.current = true;
              setNotice("pending");
              return;
            }
            void navigate({ to: "/payment/success" });
          },
          onCancel: () => {
            if (!capturePending.current) setNotice("cancelled");
          },
          onError: () => {
            if (!capturePending.current) setNotice((current) => current === "create" || current === "credentials" ? current : "error");
          },
        });
        if (!buttons.isEligible()) {
          setState("unconfigured");
          return;
        }
        buttons
          .render(element)
          .then(() => {
            if (active) setState("ready");
          })
          .catch(() => {
            if (active) setState("error");
          });
      })
      .catch(() => {
        if (active) setState("error");
      });
    return () => {
      active = false;
      element?.replaceChildren();
    };
  }, [clientId, total, attempt, navigate, createOrder, captureOrder, funding]);

  const isCard = funding === "card";
  return (
    <section className="mt-5 space-y-4 border-t pt-5" aria-label={isCard ? t("Πληρωμή με κάρτα", "Card payment") : t("Πληρωμή PayPal", "PayPal payment")}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl">{isCard ? t("Κάρτα", "Card") : "PayPal"}</h2>
        <span className="font-semibold">{euro(total)}</span>
      </div>
      <p className="text-sm text-muted-foreground">
        {isCard
          ? t("Ασφαλής πληρωμή με κάρτα.", "Secure card payment.")
          : t("Ασφαλής πληρωμή με PayPal.", "Secure payment with PayPal.")}
      </p>
      {notice && (
        <div role={notice === "cancelled" ? "status" : "alert"} className="space-y-3 border-l-2 border-primary pl-3 text-sm">
          <p>{notice === "cancelled"
            ? t("Η πληρωμή ακυρώθηκε. Τα προϊόντα και τα στοιχεία σας παραμένουν στο καλάθι.", "Payment cancelled. Your products and details remain in the cart.")
            : notice === "credentials"
              ? t("Το PayPal δεν μπόρεσε να συνδεθεί. Επικοινωνήστε με το φαρμακείο ή επιλέξτε αντικαταβολή.", "PayPal could not connect. Contact the pharmacy or choose pay on delivery.")
              : notice === "create"
                ? t("Δεν ξεκίνησε η πληρωμή. Ελέγξτε ότι είστε συνδεδεμένοι και τα στοιχεία αποστολής είναι συμπληρωμένα και δοκιμάστε ξανά.", "Payment could not start. Check that you are signed in and your shipping details are complete, then try again.")
                : notice === "pending"
                  ? t("Δεν επιβεβαιώθηκε η πληρωμή ή η αποθήκευση της παραγγελίας. Ενδέχεται να έχει γίνει χρέωση. Μην πληρώσετε ξανά, ούτε με άλλον τρόπο, πριν ελέγξετε τις παραγγελίες σας και επικοινωνήσετε με το φαρμακείο.", "Payment or order confirmation could not be verified. You may have been charged. Do not pay again, including with another method, before checking your orders and contacting the pharmacy.")
                  : t("Η υπηρεσία πληρωμής παρουσίασε σφάλμα. Ελέγξτε τις παραγγελίες σας και τη δραστηριότητα της κάρτας ή του PayPal πριν δοκιμάσετε ξανά.", "The payment service encountered an error. Check your orders and card or PayPal activity before trying again.")}</p>
          {notice === "pending" && <Button type="button" variant="outline" onClick={() => void navigate({ to: "/orders" })}>{t("Οι παραγγελίες μου", "My orders")}</Button>}
        </div>
      )}
      {state === "loading" && (
        <div role="status" className="flex items-center gap-2 text-sm">
          <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />
          {t("Φόρτωση πληρωμής…", "Loading payment…")}
        </div>
      )}
      {state === "unconfigured" && (
        <p role="status" className="flex items-start gap-2 text-sm text-muted-foreground">
          <AlertCircle className="size-5 shrink-0" />
          {t(
            "Το PayPal δεν είναι ακόμη διαθέσιμο. Επιλέξτε αντικαταβολή.",
            "PayPal is not available yet. Please choose pay on delivery.",
          )}
        </p>
      )}
      {state === "error" && (
        <div role="alert" className="space-y-3">
          <p className="text-sm text-destructive">{t("Η υπηρεσία πληρωμών δεν φορτώθηκε.", "The payment service could not load.")}</p>
          <Button type="button" variant="outline" onClick={() => setAttempt((a) => a + 1)}>
            {t("Δοκιμάστε ξανά", "Try again")}
          </Button>
        </div>
      )}
      <div ref={container} className={notice === "pending" || state === "unconfigured" || state === "error" ? "hidden" : "min-h-12 w-full"} />
    </section>
  );
}
