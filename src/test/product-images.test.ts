import { beforeEach, describe, expect, it, vi } from "vitest";
import { uploadProductImage, resolveProductImage } from "@/lib/product-images";

const { upload, createSignedUrl } = vi.hoisted(() => ({ upload: vi.fn(), createSignedUrl: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { storage: { from: () => ({ upload, createSignedUrl }) } } }));

beforeEach(() => { vi.clearAllMocks(); });

describe("product photo files", () => {
  it("uploads the selected device file and persists a storage reference", async () => {
    upload.mockResolvedValue({ error: null });
    const file = new File(["photo"], "photo.png", { type: "image/png" });
    const reference = await uploadProductImage(file);
    expect(reference).toMatch(/^product-image:.+\.png$/);
    expect(upload).toHaveBeenCalledWith(reference.replace("product-image:", ""), file, { contentType: "image/png", upsert: false });
  });
  it("resolves stored photos for catalog visitors", async () => {
    createSignedUrl.mockResolvedValue({ data: { signedUrl: "https://example.test/photo.png" }, error: null });
    expect(await resolveProductImage("product-image:photo.png")).toBe("https://example.test/photo.png");
    expect(createSignedUrl).toHaveBeenCalledWith("photo.png", 3600);
  });
  it("keeps existing product image URLs", async () => {
    expect(await resolveProductImage("https://example.test/original.png")).toBe("https://example.test/original.png");
    expect(createSignedUrl).not.toHaveBeenCalled();
  });
  it("does not upload when storage rejects access", async () => {
    upload.mockResolvedValue({ error: new Error("Access denied") });
    await expect(uploadProductImage(new File(["photo"], "photo.png", { type: "image/png" }))).rejects.toThrow("Access denied");
  });
});