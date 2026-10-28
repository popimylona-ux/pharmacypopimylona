import { createFileRoute } from "@tanstack/react-router";
import { PaymentResult } from "@/components/PaymentResult";

export const Route = createFileRoute("/payment/success")({
  head: () => ({ meta: [
    { title: "Αποτέλεσμα πληρωμής — Φαρμακείο Πόπη Μυλωνά" },
    { name: "description", content: "Επιβεβαίωση πληρωμής PayPal ή δοκιμαστικής έγκρισης IRIS." },
    { property: "og:title", content: "Αποτέλεσμα πληρωμής — Φαρμακείο Πόπη Μυλωνά" },
    { property: "og:description", content: "Αποτέλεσμα πληρωμής και καταχώρησης παραγγελίας." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: SuccessPage,
});

function SuccessPage() { return <PaymentResult success />; }