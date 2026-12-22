import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ signIn: vi.fn(), signUp: vi.fn(), otp: vi.fn(), reset: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options }),
  useNavigate: () => vi.fn(),
}));
vi.mock("@/lib/app-state", () => ({ useApp: () => ({ t: (_el: string, en: string) => en, session: null }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: {
  signInWithPassword: mocks.signIn, signUp: mocks.signUp, signInWithOtp: mocks.otp, resetPasswordForEmail: mocks.reset,
} } }));
vi.mock("@/integrations/lovable/index", () => ({ lovable: { auth: { signInWithOAuth: vi.fn() } } }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
import { Route } from "@/routes/auth";

describe("Account requests without CAPTCHA", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.signIn.mockResolvedValue({ error: null });
    mocks.signUp.mockResolvedValue({ data: { user: null }, error: null });
    mocks.otp.mockResolvedValue({ error: null });
    mocks.reset.mockResolvedValue({ error: null });
  });
  afterEach(cleanup);
  it.each([
    [null, "Sign in", mocks.signIn],
    ["New customer? Sign up", "Sign up", mocks.signUp],
    ["Sign in with email link", "Send link", mocks.otp],
    ["Forgot password?", "Send link", mocks.reset],
  ] as const)("submits %s without requiring or sending a CAPTCHA token", async (modeButton, submitName, request) => {
    const Page = Route.options.component as React.ComponentType;
    render(<Page />);
    if (modeButton) fireEvent.click(screen.getByRole("button", { name: modeButton }));
    expect(screen.getByRole("button", { name: submitName })).toBeEnabled();
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "customer@example.com" } });
    if (submitName === "Sign in" || submitName === "Sign up") {
      fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password123" } });
    }
    if (submitName === "Sign up") {
      fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Customer" } });
    }
    fireEvent.click(screen.getByRole("button", { name: submitName }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    const origin = window.location.origin;
    const expected = submitName === "Sign in"
      ? [{ email: "customer@example.com", password: "password123" }]
      : submitName === "Sign up"
        ? [{ email: "customer@example.com", password: "password123", options: { emailRedirectTo: origin, data: { full_name: "Customer" } } }]
        : modeButton === "Sign in with email link"
          ? [{ email: "customer@example.com", options: { emailRedirectTo: `${origin}/auth`, shouldCreateUser: false } }]
          : ["customer@example.com", { redirectTo: `${origin}/reset-password` }];
    expect(request.mock.calls[0]).toEqual(expected);
  });
});