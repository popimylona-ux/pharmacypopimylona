import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useApp, euro } from "@/lib/app-state";
import type { Product } from "@/lib/products";

export function ProductCard({ p }: { p: Product }) {
  const { t, lang, addToCart } = useApp();
  const name = lang === "el" ? p.name_el : p.name;
  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border bg-card shadow-soft">
      <Link to="/product/$id" params={{ id: p.id }} className="relative aspect-square overflow-hidden bg-muted">
        {p.image && <img src={p.image} alt={name} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />}
        {p.requires_prescription && <Badge className="absolute left-3 top-3 bg-accent text-accent-foreground">{t("Με συνταγή", "Prescription")}</Badge>}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <Link to="/product/$id" params={{ id: p.id }} className="font-semibold leading-snug hover:text-primary">{name}</Link>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
          <span className="font-serif text-xl text-primary">{euro(p.price)}</span>
          <Button
            size="sm"
            disabled={p.stock <= 0}
            onClick={() => {
              addToCart({ id: p.id, name: p.name, name_el: p.name_el, price: Number(p.price), image: p.image });
              toast.success(t("Προστέθηκε στο καλάθι", "Added to cart"));
            }}
          >
            {p.stock <= 0 ? t("Εξαντλήθηκε", "Sold out") : t("Στο καλάθι", "Add")}
          </Button>
        </div>
      </div>
    </div>
  );
}
