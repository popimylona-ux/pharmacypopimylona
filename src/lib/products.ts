import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { resolveProductImages } from "@/lib/product-images";

export type Product = {
  id: string; name: string; name_el: string; category: string; price: number;
  description: string; description_el: string; image: string | null;
  requires_prescription: boolean; stock: number;
  image_source?: string | null;
};

async function withImages(products: Product[]): Promise<Product[]> {
  const images = await resolveProductImages(products.map((p) => p.image));
  return products.map((product, i) => ({ ...product, image_source: product.image, image: images[i] ?? null }));
}

export const productsQuery = queryOptions({
  queryKey: ["products"],
  staleTime: 0,
  refetchInterval: 30 * 60 * 1000,
  queryFn: async () => {
    const { data, error } = await supabase.from("products").select("*").order("created_at");
    if (error) throw error;
    return withImages(data as Product[]);
  },
});

export const productQuery = (id: string) =>
  queryOptions({
    queryKey: ["product", id],
    refetchInterval: 30 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data ? (await withImages([data as Product]))[0] ?? null : null;
    },
  });
