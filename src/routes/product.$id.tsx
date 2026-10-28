import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { productQuery } from "@/lib/products";
import { useApp, euro } from "@/lib/app-state";

export const Route = createFileRoute("/product/$id")({
  loader: async ({ context, params }) => {
    const p = await context.queryClient.ensureQueryData(productQuery(params.id));
    if (!p) throw notFound();
    return p;
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData ? `${loaderData.name_el} — Φαρμακείο Πόπη Μυλωνά` : "Προϊόν — Φαρμακείο Πόπη Μυλωνά" },
      { name: "description", content: loaderData?.description_el || "Προϊόν φαρμακείου" },
      { property: "og:title", content: `${loaderData?.name_el ?? "Προϊόν"} — Φαρμακείο Πόπη Μυλωνά` },
      { property: "og:description", content: loaderData?.description_el || "Προϊόν φαρμακείου" },
      ...(loaderData?.image?.startsWith("https://") ? [{ property: "og:image", content: loaderData.image }, { name: "twitter:image", content: loaderData.image }] : []),
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  notFoundComponent: () => <div className="p-16 text-center">Το προϊόν δεν βρέθηκε. <Link to="/" className="text-primary underline">Αρχική</Link></div>,
  component: ProductPage,
});

function ProductPage() {
  const { id } = Route.useParams();
  const { data: p } = useSuspenseQuery(productQuery(id));
  const { t, lang, addToCart } = useApp();
  const [qty, setQty] = useState(1);
  if (!p) return null;
  const name = lang === "el" ? p.name_el : p.name;
  const desc = lang === "el" ? p.description_el : p.description;
  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-12 md:grid-cols-2">
      <div className="overflow-hidden rounded-3xl bg-muted">{p.image && <img src={p.image} alt={name} className="size-full object-cover" />}</div>
      <div className="flex flex-col gap-4">
        <Link to="/" className="text-sm text-muted-foreground hover:text-primary">← {t("Πίσω στα προϊόντα", "Back to products")}</Link>
        <h1 className="text-4xl">{name}</h1>
        {p.requires_prescription && <Badge className="w-fit bg-accent text-accent-foreground">{t("Απαιτείται συνταγή", "Prescription required")}</Badge>}
        <p className="text-muted-foreground">{desc}</p>
        <div className="font-serif text-3xl text-primary">{euro(p.price)}</div>
        <div className="text-sm text-muted-foreground">{p.stock > 0 ? t(`Διαθέσιμα: ${p.stock}`, `In stock: ${p.stock}`) : t("Εξαντλήθηκε", "Sold out")}</div>
        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-full border">
            <Button variant="ghost" size="icon" onClick={() => setQty(Math.max(1, qty - 1))}>−</Button>
            <span className="w-8 text-center">{qty}</span>
            <Button variant="ghost" size="icon" onClick={() => setQty(Math.min(p.stock, qty + 1))}>+</Button>
          </div>
          <Button size="lg" disabled={p.stock <= 0} onClick={() => { addToCart({ id: p.id, name: p.name, name_el: p.name_el, price: Number(p.price), image: p.image }, qty); toast.success(t("Προστέθηκε στο καλάθι", "Added to cart")); }}>
            {t("Προσθήκη στο καλάθι", "Add to cart")}
          </Button>
        </div>
      </div>
    </div>
  );
}
