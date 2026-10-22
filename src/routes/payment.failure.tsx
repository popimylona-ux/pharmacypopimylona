import { createFileRoute } from "@tanstack/react-router";
import { PaymentResult } from "@/components/PaymentResult";

export const Route = createFileRoute("/payment/failure")({
  head: () => ({ meta: [
    { title: "Αποτυχία πληρωμής IRIS — Φαρμακείο Πόπη Μυλωνά" },
    { name: "description", content: "Η πληρωμή IRIS δεν ολοκληρώθηκε. Επιστρέψτε στο καλάθι σας." },
    { property: "og:title", content: "Αποτυχία πληρωμής IRIS — Φαρμακείο Πόπη Μυλωνά" },
    { property: "og:description", content: "Επιστροφή στο καλάθι μετά από αποτυχημένη πληρωμή IRIS." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: FailurePage,
});

function FailurePage() { return <PaymentResult success={false} />; }