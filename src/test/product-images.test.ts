import { beforeEach, describe, expect, it, vi } from "vitest";
import { uploadProductImage, resolveProductImage, resolveProductImages } from "@/lib/product-images";

const { upload, createSignedUrl, sign } = vi.hoisted(() => ({ upload: vi.fn(), createSignedUrl: vi.fn(), sign: vi.fn() }));
vi.mock("@/lib/product-images.functions", () => ({ signProductImages: sign }));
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
  it("shows stored photos through shop-issued links, never by reading storage from the browser", async () => {
    sign.mockResolvedValue({ urls: { "photo.png": "/storage/v1/object/sign/product-images/photo.png?token=t" } });
    const url = await resolveProductImage("product-image:photo.png");
    expect(url).toMatch(/\/storage\/v1\/object\/sign\/product-images\/photo\.png\?token=t$/);
    expect(sign).toHaveBeenCalledWith({ data: { paths: ["photo.png"] } });
    expect(createSignedUrl).not.toHaveBeenCalled();
  });
  it("hides a stored photo the shop does not issue a link for", async () => {
    sign.mockResolvedValue({ urls: {} });
    expect(await resolveProductImages(["product-image:other.png", null])).toEqual([null, null]);
  });
  it("keeps existing product image URLs", async () => {
    expect(await resolveProductImage("https://example.test/original.png")).toBe("https://example.test/original.png");
    expect(sign).not.toHaveBeenCalled();
  });
  it("does not upload when storage rejects access", async () => {
    upload.mockResolvedValue({ error: new Error("Access denied") });
    await expect(uploadProductImage(new File(["photo"], "photo.png", { type: "image/png" }))).rejects.toThrow("Access denied");
  });
});