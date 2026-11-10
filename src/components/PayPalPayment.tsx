import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AlertCircle, LoaderCircle } from "lucide-react";
import { useApp, euro } from "@/lib/app-state";
import { Button } from "@/components/ui/button";
import { PAYPAL_RESULT_KEY, loadPayPal, paypalSdkUrl } from "@/lib/paypal";
import { createPayPalOrder, capturePayPalOrder, placeGuestOrder, captureGuestPayPalOrder } from "@/lib/paypal.functions";
import { guestCheckoutSchema, GUEST_ORDER_KEY } from "@/lib/guest-checkout";
import { PAYPAL_CLIENT_ID } from "@/lib/paypal-config";

// Official wallet/card buttons; approval calls authenticated capture and
// atomic order finalization before clearing the cart or showing success.
type Shipping = { full_name: string; phone: string; email?: string; address: string; city: string; postal_code: string; notes: string; delivery_method?: string };

export function PayPalPayment({
  total,
  items = [],
  shipping,
  onPaid,
  guestToken,
}: {
  total: number;
  items?: { id: string; quantity: number }[];
  shipping?: Shipping;
  onPaid?: () => void;
  guestToken?: string | undefined;
}) {
  const { t } = useApp();
  const navigate = useNavigate();
  const createOrder = useServerFn(createPayPalOrder);
  const captureOrder = useServerFn(capturePayPalOrder);
  const createGuest = useServerFn(placeGuestOrder);
  const captureGuest = useServerFn(captureGuestPayPalOrder);
  const [state, setState] = useState<"loading" | "ready" | "unconfigured" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const container = useRef<HTMLDivElement>(null);
  const clientId = PAYPAL_CLIENT_ID;
  const latest = useRef({ items, shipping, onPaid, guestToken });
  latest.current = { items, shipping, onPaid, guestToken };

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
        const buttons = paypal.Buttons({
          createOrder: async () => {
            const current = latest.current;
            if (!current.shipping) throw new Error("Missing shipping details");
            if (current.guestToken) {
              const input = guestCheckoutSchema.parse({ token: current.guestToken, items: current.items, shipping: current.shipping });
              localStorage.setItem(GUEST_ORDER_KEY, current.guestToken);
              const result = await createGuest({ data: { ...input, payment: "paypal" } });
              if (!result.paypalOrderId) throw new Error("Missing PayPal order");
              return result.paypalOrderId;
            }
            const { orderId } = await createOrder({ data: { items: current.items, shipping: current.shipping } });
            return orderId;
          },
          onApprove: async (approval?: { orderID?: string }) => {
            try {
              if (!approval?.orderID) throw new Error("missing");
              const token = latest.current.guestToken;
              const result = token ? await captureGuest({ data: { token, paypalOrderId: approval.orderID } }) : await captureOrder({ data: { paypalOrderId: approval.orderID } });
              sessionStorage.setItem(PAYPAL_RESULT_KEY, JSON.stringify({ status: "captured", amount: result.amount, orderId: result.orderId }));
              latest.current.onPaid?.();
            } catch {
              void navigate({ to: "/payment/failure" });
              return;
            }
            void navigate({ to: latest.current.guestToken ? "/guest-order" : "/payment/success" });
          },
          onCancel: () => void navigate({ to: "/payment/failure" }),
          onError: () => void navigate({ to: "/payment/failure" }),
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
  }, [clientId, total, attempt, navigate, createOrder, captureOrder, createGuest, captureGuest]);

  return (
    <section className="mt-5 space-y-4 border-t pt-5" aria-label={t("Πληρωμή PayPal", "PayPal payment")}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl">PayPal</h2>
        <span className="font-semibold">{euro(total)}</span>
      </div>
      <p className="text-sm text-muted-foreground">
        {t(
          "Ασφαλής πληρωμή με PayPal ή κάρτα.",
          "Secure payment with PayPal or card.",
        )}
      </p>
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
      <div ref={container} className={state === "unconfigured" || state === "error" ? "hidden" : "min-h-12 w-full"} />
    </section>
  );
}
