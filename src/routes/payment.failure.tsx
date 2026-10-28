import { createFileRoute } from "@tanstack/react-router";
import { PaymentResult } from "@/components/PaymentResult";

export const Route = createFileRoute("/payment/failure")({
  head: () => ({ meta: [
    { title: "Αποτυχία πληρωμής — Φαρμακείο Πόπη Μυλωνά" },
    { name: "description", content: "Δεν επιβεβαιώθηκε η ολοκλήρωση πληρωμής." },
    { property: "og:title", content: "Αποτυχία πληρωμής — Φαρμακείο Πόπη Μυλωνά" },
    { property: "og:description", content: "Ελέγξτε την κατάσταση της πληρωμής και της παραγγελίας σας." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: FailurePage,
});

function FailurePage() { return <PaymentResult success={false} />; }