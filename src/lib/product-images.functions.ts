import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const BUCKET = "product-images";
const PREFIX = "product-image:";
const pathSchema = z.string().regex(/^[0-9a-f-]{36}\.(jpeg|png|webp|gif)$/i);

// Product photos live in private storage. Visitors only ever receive
// temporary links for photos that a product in the catalog actually uses.
export const signProductImages = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ paths: z.array(pathSchema).max(500) }).parse(input))
  .handler(async ({ data }) => {
    const wanted = [...new Set(data.paths)];
    if (wanted.length === 0) return { urls: {} as Record<string, string> };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: used, error } = await supabaseAdmin.from("products").select("image").in("image", wanted.map((p) => `${PREFIX}${p}`));
    if (error) throw new Error("Could not load product photos");
    const allowed = (used ?? []).map((row) => String(row.image).slice(PREFIX.length));
    if (allowed.length === 0) return { urls: {} as Record<string, string> };
    const { data: signed, error: signError } = await supabaseAdmin.storage.from(BUCKET).createSignedUrls(allowed, 3600);
    if (signError) throw new Error("Could not load product photos");
    const urls: Record<string, string> = {};
    for (const item of signed ?? []) {
      if (!item.path || !item.signedUrl || item.error) continue;
      // Return only the storage path and token; the browser adds its own backend address.
      const url = new URL(item.signedUrl);
      urls[item.path] = `${url.pathname}${url.search}`;
    }
    return { urls };
  });
