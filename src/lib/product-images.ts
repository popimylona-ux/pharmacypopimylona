import { supabase } from "@/integrations/supabase/client";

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

export async function resolveProductImage(image: string | null): Promise<string | null> {
  if (!image?.startsWith(PREFIX)) return image;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(image.slice(PREFIX.length), 3600);
  if (error) throw error;
  return data.signedUrl;
}

export async function removeUploadedProductImage(image: string): Promise<void> {
  if (!image.startsWith(PREFIX)) return;
  await supabase.storage.from(BUCKET).remove([image.slice(PREFIX.length)]);
}