import { afterEach, describe, expect, it, vi } from "vitest";

const route = vi.hoisted(() => ({
  post: null as null | ((input: { request: Request }) => Promise<Response>),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: { server: { handlers: { POST: NonNullable<typeof route.post> } } }) => {
    route.post = options.server.handlers.POST;
    return options;
  },
}));

import "@/routes/lovable/email/transactional/preview";

afterEach(() => vi.unstubAllEnvs());

function request(token?: string) {
  if (!route.post) throw new Error("Preview handler was not registered");
  return route.post({ request: new Request("http://localhost/lovable/email/transactional/preview", {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  }) });
}

describe("email preview authorization", () => {
  it("fails closed when the server key is missing", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "");
    expect((await request()).status).toBe(500);
  });

  it("rejects callers without the configured key", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "test-preview-key");
    expect((await request("wrong-key")).status).toBe(401);
    expect((await request()).status).toBe(401);
  });

  it("allows the authorized dashboard to read the template registry", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "test-preview-key");
    const response = await request("test-preview-key");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ templates: [] });
  });
});