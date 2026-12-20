import { Turnstile } from "@marsidev/react-turnstile";
import { useState } from "react";

export default function AuthCaptcha({ siteKey, action, onToken, t }: {
  siteKey: string;
  action: string;
  onToken: (token: string) => void;
  t: (el: string, en: string) => string;
}) {
  const [failed, setFailed] = useState(false);
  return <div className="min-h-16" aria-label={t("Έλεγχος ασφαλείας", "Security check")}>
    <Turnstile siteKey={siteKey} options={{ size: "flexible", theme: "auto", action }}
      onSuccess={(token) => { setFailed(false); onToken(token); }}
      onExpire={() => onToken("")}
      onError={() => { setFailed(true); onToken(""); }}
      onTimeout={() => { setFailed(true); onToken(""); }}
    />
    {failed && <p role="alert" className="text-sm text-destructive">{t("Ο έλεγχος ασφαλείας απέτυχε. Δοκιμάστε ξανά ή ανανεώστε τη σελίδα.", "Security check failed. Try again or reload the page.")}</p>}
  </div>;
}