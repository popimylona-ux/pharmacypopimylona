import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Mail, Smartphone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApp } from "@/lib/app-state";
import { normalizePhoneNumber } from "@/lib/phone-auth";

type AuthMode = "in" | "up" | "forgot" | "link" | "phone";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Σύνδεση στο myPharmacy Popi Mylona" },
      { name: "description", content: "Συνδεθείτε στον λογαριασμό myPharmacy Popi Mylona με email, SMS, Google ή Microsoft." },
      { property: "og:title", content: "Σύνδεση στο myPharmacy Popi Mylona" },
      { property: "og:description", content: "Συνδεθείτε στον λογαριασμό σας με email, SMS, Google ή Microsoft." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { t, session } = useApp();
  const navigate = useNavigate();
  const [mode, setMode] = useState<AuthMode>("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [smsCode, setSmsCode] = useState("");
  const [smsSent, setSmsSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  function changeMode(next: AuthMode) {
    setMode(next);
    setSent(false);
    setPassword("");
    setSmsCode("");
    setSmsSent(false);
  }

  useEffect(() => { if (session) navigate({ to: "/account" }); }, [session, navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "phone") {
        const normalizedPhone = normalizePhoneNumber(phone);
        if (!normalizedPhone) {
          throw new Error(t("Εισαγάγετε έγκυρο κινητό τηλέφωνο, π.χ. 6912345678 ή +306912345678.", "Enter a valid mobile number, e.g. 6912345678 or +306912345678."));
        }
        setPhone(normalizedPhone);
        if (!smsSent) {
          const { error } = await supabase.auth.signInWithOtp({ phone: normalizedPhone, options: { channel: "sms" } });
          if (error) throw error;
          setSmsSent(true);
        } else {
          const { error } = await supabase.auth.verifyOtp({ phone: normalizedPhone, token: smsCode.trim(), type: "sms" });
          if (error) throw error;
        }
      } else if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === "up") {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin, data: { full_name: name } } });
        if (error) throw error;
        if (data.user && data.user.identities?.length === 0) {
          toast.error(t("Υπάρχει ήδη λογαριασμός με αυτό το email. Συνδεθείτε (π.χ. με Google) ή πατήστε «Ξέχασα τον κωδικό».", "An account with this email already exists. Sign in (e.g. with Google) or use 'Forgot password'."), { duration: 10000 });
          return;
        }
        toast.success(t("Ελέγξτε το email σας για επιβεβαίωση.", "Check your email to confirm."));
      } else if (mode === "link") {
        const { error } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: `${window.location.origin}/auth`, shouldCreateUser: false },
        });
        if (error) throw error;
        setSent(true);
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        toast.success(t("Σας στείλαμε σύνδεσμο επαναφοράς.", "Reset link sent."));
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function social(provider: "google" | "apple" | "microsoft") {
    setBusy(true);
    try {
      const r = await lovable.auth.signInWithOAuth(provider, { redirect_uri: `${window.location.origin}/auth` });
      if (r.error) throw r.error;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const heading = mode === "up"
    ? t("Δημιουργία λογαριασμού", "Create account")
    : mode === "forgot"
      ? t("Ξεχάσατε τον κωδικό;", "Forgot password")
      : mode === "link"
        ? t("Σύνδεση μέσω email", "Sign in by email link")
        : mode === "phone"
          ? t("Σύνδεση με SMS", "Sign in with SMS")
          : t("Σύνδεση στον λογαριασμό μου στο myPharmacy Popi Mylona", "Login to myPharmacy Popi Mylona account");

  return (
    <div className="mx-auto max-w-sm px-4 py-10 sm:py-16">
      <h1 className="break-words text-3xl leading-tight">{heading}</h1>
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
        {mode === "up" && <div><Label htmlFor="auth-name">{t("Ονοματεπώνυμο", "Full name")}</Label><Input id="auth-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required /></div>}
        {mode === "phone" ? (
          <>
            <div>
              <Label htmlFor="auth-phone">{t("Αριθμός κινητού", "Mobile number")}</Label>
              <Input id="auth-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+30 6912345678" value={phone} onChange={(e) => { setPhone(e.target.value); setSmsSent(false); setSmsCode(""); }} disabled={smsSent} required />
              <p className="mt-1 text-xs text-muted-foreground">{t("Για ελληνικό αριθμό μπορείτε να παραλείψετε το +30.", "For a Greek number, you can leave out +30.")}</p>
            </div>
            {smsSent && <div><Label htmlFor="auth-sms-code">{t("Κωδικός SMS", "SMS code")}</Label><Input id="auth-sms-code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={10} value={smsCode} onChange={(e) => setSmsCode(e.target.value)} required autoFocus /></div>}
            <Button type="submit" disabled={busy}>{busy ? t("Παρακαλώ περιμένετε…", "Please wait…") : smsSent ? t("Επιβεβαίωση κωδικού", "Verify code") : t("Αποστολή κωδικού SMS", "Send SMS code")}</Button>
            {smsSent && <p role="status" className="text-sm text-muted-foreground">{t(`Στάλθηκε κωδικός στο ${phone}.`, `A code was sent to ${phone}.`)}</p>}
            {smsSent && <Button type="button" variant="link" disabled={busy} onClick={() => { setSmsSent(false); setSmsCode(""); }}>{t("Αλλαγή αριθμού ή εκ νέου αποστολή", "Change number or send a new code")}</Button>}
            {!smsSent && <p className="text-xs text-muted-foreground">{t("Αν ο αριθμός είναι νέος, θα δημιουργηθεί λογαριασμός αυτόματα.", "If your number is new, an account will be created automatically.")}</p>}
          </>
        ) : (
          <>
            <div><Label htmlFor="auth-email">Email</Label><Input id="auth-email" type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setSent(false); }} required /></div>
            {(mode === "in" || mode === "up") && <div><Label htmlFor="auth-password">{t("Κωδικός", "Password")}</Label><Input id="auth-password" type="password" autoComplete={mode === "up" ? "new-password" : "current-password"} minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required /></div>}
            <Button type="submit" disabled={busy}>{busy ? t("Παρακαλώ περιμένετε…", "Please wait…") : mode === "up" ? t("Εγγραφή", "Sign up") : mode === "forgot" || mode === "link" ? t("Αποστολή συνδέσμου", "Send link") : t("Σύνδεση", "Sign in")}</Button>
            {sent && <p role="status" className="text-sm text-muted-foreground">{t("Αν υπάρχει λογαριασμός με αυτό το email, θα λάβετε σύνδεσμο σύνδεσης. Ελέγξτε και τα ανεπιθύμητα.", "If an account exists for this email, you’ll receive a sign-in link. Check your spam folder too.")}</p>}
          </>
        )}
      </form>
      {(mode === "in" || mode === "up") && <div className="mt-4 flex flex-col gap-2">
        <Button variant="outline" disabled={busy} onClick={() => social("google")}>{t("Συνέχεια με Google", "Continue with Google")}</Button>
        <Button variant="outline" disabled={busy} onClick={() => social("microsoft")}>{t("Συνέχεια με Microsoft", "Continue with Microsoft")}</Button>
        {mode === "in" && <Button variant="outline" disabled={busy} onClick={() => changeMode("phone")}><Smartphone aria-hidden="true" />{t("Σύνδεση με SMS", "Sign in with SMS")}</Button>}
        {mode === "in" && <Button variant="outline" disabled={busy} onClick={() => changeMode("link")}><Mail aria-hidden="true" />{t("Σύνδεση με σύνδεσμο email", "Sign in with email link")}</Button>}
      </div>}
      <div className="mt-6 flex flex-col gap-1 text-sm">
        {mode !== "in" && <Button variant="link" disabled={busy} onClick={() => changeMode("in")}>{t("Έχετε λογαριασμό; Σύνδεση", "Have an account? Sign in")}</Button>}
        {mode !== "up" && <Button variant="link" disabled={busy} onClick={() => changeMode("up")}>{t("Νέος πελάτης; Εγγραφή", "New customer? Sign up")}</Button>}
        {mode === "in" && <Button variant="link" disabled={busy} className="text-muted-foreground" onClick={() => changeMode("forgot")}>{t("Ξεχάσατε τον κωδικό;", "Forgot password?")}</Button>}
      </div>
    </div>
  );
}
