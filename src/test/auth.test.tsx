import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ otp: vi.fn(), social: vi.fn(), navigate: vi.fn(), error: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (options: any) => ({ options }), useNavigate: () => mocks.navigate }));
vi.mock("@/lib/app-state", () => ({ useApp: () => ({ t: (_el: string, en: string) => en, session: null }) }));
vi.mock("@/lib/captcha", () => ({ TURNSTILE_SITE_KEY: "" }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signInWithOtp: mocks.otp } } }));
vi.mock("@/integrations/lovable/index", () => ({ lovable: { auth: { signInWithOAuth: mocks.social } } }));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));
import { Route } from "@/routes/auth";

describe("Additional account sign-in", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.otp.mockResolvedValue({ error: null }); mocks.social.mockResolvedValue({}); });
  afterEach(cleanup);
  it("signs in with microsoft through the managed provider and public return page", async () => {
    const Page = Route.options.component as React.ComponentType;
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Continue with Microsoft" }));
    await waitFor(() => expect(mocks.social).toHaveBeenCalledWith("microsoft", { redirect_uri: `${window.location.origin}/auth` }));
  });
  it("offers no Apple sign-in option", () => {
    const Page = Route.options.component as React.ComponentType;
    render(<Page />);
    expect(screen.queryByRole("button", { name: "Continue with Apple" })).toBeNull();
  });
  it("requests a passwordless link for an existing account without creating a new user", async () => {
    const Page = Route.options.component as React.ComponentType;
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Sign in with email link" }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "customer@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send link" }));
    await waitFor(() => expect(mocks.otp).toHaveBeenCalledWith({ email: "customer@example.com", options: { emailRedirectTo: `${window.location.origin}/auth`, shouldCreateUser: false } }));
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
  it("does not navigate when sending the email fails", async () => {
    mocks.otp.mockResolvedValue({ error: new Error("Email unavailable") });
    const Page = Route.options.component as React.ComponentType;
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Sign in with email link" }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "customer@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send link" }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("Email unavailable"));
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
});