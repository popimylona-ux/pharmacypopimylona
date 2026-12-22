import { Mail, Phone } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useApp } from "@/lib/app-state";
import {
  PHARMACY_EMAIL,
  PHARMACY_EMAIL_HREF,
  PHARMACY_PHONE_DISPLAY,
  PHARMACY_PHONE_HREF,
} from "@/lib/contact";

export function SiteFooter() {
  const { t } = useApp();
  return (
    <footer className="border-t py-8 text-sm text-muted-foreground">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 text-center">
        <div className="font-serif text-base font-semibold text-foreground">
          {t("Φαρμακείο Πόπη Μυλωνά", "Pharmacy Popi Mylona")}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
          <a className="inline-flex items-center gap-2 transition-colors hover:text-primary" href={PHARMACY_PHONE_HREF}>
            <Phone className="size-4" aria-hidden />
            <span>{PHARMACY_PHONE_DISPLAY}</span>
          </a>
          <a className="inline-flex items-center gap-2 break-all transition-colors hover:text-primary" href={PHARMACY_EMAIL_HREF}>
            <Mail className="size-4" aria-hidden />
            <span>{PHARMACY_EMAIL}</span>
          </a>
        </div>
        <Link to="/terms" className="underline underline-offset-4 transition-colors hover:text-primary">
          {t("Όροι και Προϋποθέσεις", "Terms and Conditions")}
        </Link>
        <div>
          {t("Είμαστε στη διάθεσή σας", "We are at your service")} · © {new Date().getFullYear()}
        </div>
      </div>
    </footer>
  );
}
