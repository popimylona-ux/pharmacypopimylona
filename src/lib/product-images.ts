import { supabase } from "@/integrations/supabase/client";
import { signProductImages } from "@/lib/product-images.functions";

const BUCKET = "product-images";
const PREFIX = "product-image:";

export async function uploadProductImage(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
    throw new Error("Επιλέξτε εικόνα JPG, PNG, WebP ή GIF.");
  }
  if (file.size > 10 * 1024 * 1024) throw new Error("Η εικόνα πρέπει να είναι έως 10 MB.");
  const extension = file.type.split("/")[1];
  const path = `${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return `${PREFIX}${path}`;
}

// Stored photos are private: the server hands out temporary links for photos
// that catalog products use. Other image values (plain URLs) pass through.
export async function resolveProductImages(images: (string | null)[]): Promise<(string | null)[]> {
  const paths = [...new Set(images.filter((i): i is string => !!i?.startsWith(PREFIX)).map((i) => i.slice(PREFIX.length)))];
  if (paths.length === 0) return images;
  const { urls } = await signProductImages({ data: { paths } });
  const base = String(import.meta.env["VITE_SUPABASE_URL"] ?? "").replace(/\/$/, "");
  return images.map((image) => {
    if (!image?.startsWith(PREFIX)) return image;
    const signed = urls[image.slice(PREFIX.length)];
    return signed ? `${base}${signed}` : null;
  });
}

export async function resolveProductImage(image: string | null): Promise<string | null> {
  return (await resolveProductImages([image]))[0] ?? null;
}

export async function removeUploadedProductImage(image: string): Promise<void> {
  if (!image.startsWith(PREFIX)) return;
  await supabase.storage.from(BUCKET).remove([image.slice(PREFIX.length)]);
}