import { createFileRoute } from "@tanstack/react-router";
import { PaymentResult } from "@/components/PaymentResult";

export const Route = createFileRoute("/payment/success")({
  head: () => ({ meta: [
    { title: "Έγκριση IRIS — Φαρμακείο Πόπη Μυλωνά" },
    { name: "description", content: "Αποτέλεσμα δοκιμαστικής έγκρισης πληρωμής IRIS μέσω EveryPay." },
    { property: "og:title", content: "Έγκριση IRIS — Φαρμακείο Πόπη Μυλωνά" },
    { property: "og:description", content: "Αποτέλεσμα έγκρισης πληρωμής IRIS μέσω EveryPay." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: SuccessPage,
});

function SuccessPage() { return <PaymentResult success />; }