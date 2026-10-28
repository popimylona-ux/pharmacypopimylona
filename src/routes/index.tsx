import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Search, Truck, ShieldCheck, MessageCircle } from "lucide-react";
import heroImg from "@/assets/hero.jpg";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/ProductCard";
import { productsQuery } from "@/lib/products";
import { CATEGORIES, useApp } from "@/lib/app-state";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Φαρμακείο Πόπη Μυλωνά — Online παραγγελίες" },
      { name: "description", content: "Φάρμακα, βιταμίνες και περιποίηση με παράδοση στο σπίτι. Ρωτήστε τον AI φαρμακοποιό μας." },
      { property: "og:title", content: "Φαρμακείο Πόπη Μυλωνά" },
      { property: "og:description", content: "Online φαρμακείο με παράδοση στο σπίτι και AI φαρμακοποιό." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQuery),
  component: Index,
});

function Index() {
  const { data: products } = useSuspenseQuery(productsQuery);
  const { t, lang } = useApp();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      products.filter(
        (p) =>
          (!cat || p.category === cat) &&
          (p.name + " " + p.name_el).toLowerCase().includes(q.toLowerCase()),
      ),
    [products, q, cat],
  );

  return (
    <div>
      <section className="relative overflow-hidden">
        <img src={heroImg} alt="" width={1600} height={912} className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-hero-overlay" />
        <div className="relative mx-auto max-w-6xl px-4 py-24 text-primary-foreground md:py-32">
          <h1 className="max-w-xl text-4xl font-semibold md:text-6xl">
            {t("Η φροντίδα σας, ένα κλικ μακριά.", "Your care, one click away.")}
          </h1>
          <p className="mt-4 max-w-md text-lg opacity-90">
            {t("Παραγγείλετε online και λάβετε στο σπίτι σας. Ρωτήστε τον AI φαρμακοποιό μας οποιαδήποτε ώρα.",
               "Order online and get it delivered. Ask our AI pharmacist anytime.")}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" variant="secondary" asChild><a href="#shop">{t("Αγορές", "Shop now")}</a></Button>
            <Button size="lg" variant="outline" className="border-primary-foreground/60 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground" asChild>
              <Link to="/chat"><MessageCircle /> {t("Ρωτήστε τον φαρμακοποιό", "Ask the pharmacist")}</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-10 sm:grid-cols-3">
        {[
          [Truck, t("Γρήγορη παράδοση", "Fast delivery"), t("Στην πόρτα σας", "To your door")],
          [ShieldCheck, t("Ασφαλείς πληρωμές", "Secure payments"), "Visa · Mastercard · Apple Pay"],
          [MessageCircle, t("AI φαρμακοποιός", "AI pharmacist"), t("24/7 απαντήσεις", "24/7 answers")],
        ].map(([Icon, title, sub], i) => {
          const I = Icon as typeof Truck;
          return (
            <div key={i} className="flex items-center gap-3 rounded-2xl bg-secondary p-4">
              <I className="size-6 text-primary" />
              <div><div className="font-semibold">{title as string}</div><div className="text-sm text-muted-foreground">{sub as string}</div></div>
            </div>
          );
        })}
      </section>

      <section id="shop" className="mx-auto max-w-6xl px-4 pb-16">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <h2 className="text-3xl">{t("Προϊόντα", "Products")}</h2>
          <div className="relative md:w-72">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder={t("Αναζήτηση…", "Search…")} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" variant={cat === null ? "default" : "outline"} onClick={() => setCat(null)}>{t("Όλα", "All")}</Button>
          {CATEGORIES.map((c) => (
            <Button key={c.key} size="sm" variant={cat === c.key ? "default" : "outline"} onClick={() => setCat(c.key)}>
              {lang === "el" ? c.el : c.en}
            </Button>
          ))}
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {filtered.map((p) => <ProductCard key={p.id} p={p} />)}
        </div>
        {filtered.length === 0 && <p className="py-12 text-center text-muted-foreground">{t("Δεν βρέθηκαν προϊόντα.", "No products found.")}</p>}
      </section>
    </div>
  );
}
