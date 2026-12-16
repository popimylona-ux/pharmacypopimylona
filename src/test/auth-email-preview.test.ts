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

import "@/routes/lovable/email/auth/preview";

afterEach(() => vi.unstubAllEnvs());

function request(token?: string, type = "signup") {
  if (!route.post) throw new Error("Preview handler was not registered");
  return route.post({ request: new Request("http://localhost/lovable/email/auth/preview", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ type }),
  }) });
}

describe("authentication email preview authorization", () => {
  it("fails closed when the server key is missing", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "");
    expect((await request()).status).toBe(500);
  });

  it("rejects callers without the configured key", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "test-preview-key");
    expect((await request("wrong-key")).status).toBe(401);
    expect((await request()).status).toBe(401);
  });

  it.each(["signup", "invite", "magiclink", "recovery", "email_change", "reauthentication"])("renders the %s template for an authorized dashboard", async (type) => {
    vi.stubEnv("LOVABLE_API_KEY", "test-preview-key");
    const response = await request("test-preview-key", type);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
    expect((await response.text()).length).toBeGreaterThan(0);
  });

  it("rejects unknown templates", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "test-preview-key");
    expect((await request("test-preview-key", "unknown")).status).toBe(400);
  });
});
