import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AlertCircle, LoaderCircle } from "lucide-react";
import { useApp, euro } from "@/lib/app-state";
import { Button } from "@/components/ui/button";
import { EVERYPAY_RESULT_KEY, irisPayformOptions, loadEveryPay, paymentOutcome, type EveryPayResponse, type IrisSessionHandler } from "@/lib/everypay";

// The merchant's authenticated session service must return an EveryPay signature.
// No private credentials or fabricated signatures belong in this browser component.
export function EveryPayIrisPayment({ total, email, createSession }: { total: number; email: string; createSession?: IrisSessionHandler }) {
  const { t, lang } = useApp();
  const navigate = useNavigate();
  const [state, setState] = useState<"loading" | "ready" | "unconfigured" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const container = useRef<HTMLDivElement>(null);
  const publicKey = import.meta.env['VITE_EVERYPAY_PUBLIC_KEY'] as string | undefined;

  useEffect(() => {
    let active = true;
    let completed = false;
    const element = container.current;
    setState("loading");
    const finish = (response: EveryPayResponse) => {
      if (!active || completed) return;
      if (response.onLoad) { setState("ready"); return; }
      const status = paymentOutcome(response);
      if (!status) return;
      completed = true;
      try {
        sessionStorage.setItem(EVERYPAY_RESULT_KEY, JSON.stringify({ status, token: status === "authorized" ? response.token : undefined, amount: Math.round(total * 100), sandbox: true }));
      } catch {
        void navigate({ to: "/payment/failure" });
        return;
      }
      void navigate({ to: status === "authorized" ? "/payment/success" : "/payment/failure" });
    };
    loadEveryPay().then((sdk) => {
      if (!active) return;
      if (!publicKey || !createSession) { setState("unconfigured"); return; }
      const sessionHandler: IrisSessionHandler = async (data) => {
        try {
          const signature = await createSession(data);
          if (!signature) throw new Error("Missing IRIS session signature");
          return signature;
        } catch (error) {
          finish({ response: "error" });
          throw error;
        }
      };
      sdk.payform(irisPayformOptions(publicKey, total, lang, email, sessionHandler), finish);
    }).catch(() => { if (active) setState("error"); });
    return () => { active = false; element?.replaceChildren(); };
  }, [publicKey, total, lang, email, createSession, attempt, navigate]);

  return (
    <section className="mt-5 space-y-4 border-t pt-5" aria-label={t("Πληρωμή IRIS", "IRIS payment")}>
      <div className="flex items-center justify-between gap-4"><h2 className="text-xl">IRIS</h2><span className="font-semibold">{euro(total)}</span></div>
      <p className="text-sm text-muted-foreground">{t("Δοκιμαστική πληρωμή EveryPay — δεν χρεώνονται πραγματικά χρήματα.", "EveryPay test payment — no real money is charged.")}</p>
      {state === "loading" && <div role="status" className="flex items-center gap-2 text-sm"><LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />{t("Φόρτωση πληρωμής…", "Loading payment…")}</div>}
      {state === "unconfigured" && <p role="status" className="flex items-start gap-2 text-sm text-muted-foreground"><AlertCircle className="size-5 shrink-0" />{t("Το IRIS δεν είναι ακόμη διαθέσιμο. Επιλέξτε αντικαταβολή.", "IRIS is not available yet. Please choose pay on delivery.")}</p>}
      {state === "error" && <div role="alert" className="space-y-3"><p className="text-sm text-destructive">{t("Η υπηρεσία πληρωμών δεν φορτώθηκε.", "The payment service could not load.")}</p><Button type="button" variant="outline" onClick={() => setAttempt((a) => a + 1)}>{t("Δοκιμάστε ξανά", "Try again")}</Button></div>}
      <div id="pay-form" ref={container} className={state === "unconfigured" || state === "error" ? "hidden" : "min-h-64 w-full"} />
    </section>
  );
}