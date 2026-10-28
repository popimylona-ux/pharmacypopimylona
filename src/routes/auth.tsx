import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApp } from "@/lib/app-state";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Σύνδεση — Φαρμακείο Πόπη Μυλωνά" },
      { name: "description", content: "Συνδεθείτε ή δημιουργήστε λογαριασμό." },
      { property: "og:title", content: "Σύνδεση — Φαρμακείο Πόπη Μυλωνά" },
      { property: "og:description", content: "Συνδεθείτε ή δημιουργήστε λογαριασμό." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { t, session } = useApp();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (session) navigate({ to: "/account" }); }, [session, navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "in") {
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

  async function google() {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) toast.error(String(r.error.message ?? r.error));
  }

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-3xl">{mode === "up" ? t("Δημιουργία λογαριασμού", "Create account") : mode === "forgot" ? t("Ξεχάσατε τον κωδικό;", "Forgot password") : t("Σύνδεση", "Sign in")}</h1>
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
        {mode === "up" && <div><Label>{t("Ονοματεπώνυμο", "Full name")}</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>}
        <div><Label>Email</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        {mode !== "forgot" && <div><Label>{t("Κωδικός", "Password")}</Label><Input type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required /></div>}
        <Button type="submit" disabled={busy}>{mode === "up" ? t("Εγγραφή", "Sign up") : mode === "forgot" ? t("Αποστολή", "Send link") : t("Σύνδεση", "Sign in")}</Button>
      </form>
      {mode !== "forgot" && <Button variant="outline" className="mt-3 w-full" onClick={google}>{t("Συνέχεια με Google", "Continue with Google")}</Button>}
      <div className="mt-6 flex flex-col gap-1 text-sm">
        {mode !== "in" && <button className="text-primary underline" onClick={() => setMode("in")}>{t("Έχετε λογαριασμό; Σύνδεση", "Have an account? Sign in")}</button>}
        {mode !== "up" && <button className="text-primary underline" onClick={() => setMode("up")}>{t("Νέος πελάτης; Εγγραφή", "New customer? Sign up")}</button>}
        {mode === "in" && <button className="text-muted-foreground underline" onClick={() => setMode("forgot")}>{t("Ξεχάσατε τον κωδικό;", "Forgot password?")}</button>}
      </div>
    </div>
  );
}
