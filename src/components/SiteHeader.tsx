import { Link, useNavigate } from "@tanstack/react-router";
import { ShoppingBag, MessageCircle, User, LayoutDashboard, LogOut, Cross, Phone } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-state";
import { PHARMACY_PHONE_DISPLAY, PHARMACY_PHONE_HREF } from "@/lib/contact";

export function SiteHeader() {
  const { t, lang, setLang, session, isAdmin, cart } = useApp();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const count = cart.reduce((s, c) => s + c.quantity, 0);

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-3 sm:gap-4 sm:px-4">
        <Link to="/" className="flex min-w-0 items-center gap-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Cross className="size-5" />
          </span>
          <span className="hidden font-serif text-lg font-semibold leading-tight md:inline">
            {t("Φαρμακείο", "Pharmacy")} <span className="text-primary">Πόπη Μυλωνά</span>
          </span>
        </Link>
        <nav className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1">
          <Button variant="ghost" size="sm" onClick={() => setLang(lang === "el" ? "en" : "el")}>
            {lang === "el" ? "EN" : "ΕΛ"}
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link to="/chat"><MessageCircle /> <span className="hidden sm:inline">{t("Φαρμακοποιός AI", "AI Pharmacist")}</span></Link>
          </Button>
          {isAdmin && (
            <Button asChild variant="ghost" size="sm">
              <Link to="/admin"><LayoutDashboard /> <span className="hidden sm:inline">Admin</span></Link>
            </Button>
          )}
          {session ? (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link to="/account"><User /> <span className="hidden sm:inline">{t("Λογαριασμός", "Account")}</span></Link>
              </Button>
              <Button variant="ghost" size="icon" onClick={signOut} aria-label="Sign out"><LogOut /></Button>
            </>
          ) : (
            <><Button asChild variant="ghost" size="icon"><Link to="/guest-order" aria-label={t("Παραγγελία επισκέπτη", "Guest order")} title={t("Παραγγελία επισκέπτη", "Guest order")}><User /></Link></Button><Button asChild variant="ghost" size="sm"><Link to="/auth">{t("Σύνδεση", "Sign in")}</Link></Button></>
          )}
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex" aria-label={t("Καλέστε το φαρμακείο", "Call the pharmacy")} title={t("Καλέστε το φαρμακείο", "Call the pharmacy")}>
            <a href={PHARMACY_PHONE_HREF}><Phone /> <span className="hidden lg:inline">{PHARMACY_PHONE_DISPLAY}</span></a>
          </Button>
          <Button asChild size="sm">
            <Link to="/cart"><ShoppingBag /> {count}</Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
