import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ signIn: vi.fn(), signUp: vi.fn(), otp: vi.fn(), reset: vi.fn(), social: vi.fn(), error: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options }),
  useNavigate: () => vi.fn(),
  ClientOnly: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/lib/app-state", () => ({ useApp: () => ({ t: (_el: string, en: string) => en, session: null }) }));
vi.mock("@/lib/captcha", () => ({ TURNSTILE_SITE_KEY: "test-public-key" }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: {
  signInWithPassword: mocks.signIn, signUp: mocks.signUp, signInWithOtp: mocks.otp, resetPasswordForEmail: mocks.reset,
} } }));
vi.mock("@/integrations/lovable/index", () => ({ lovable: { auth: { signInWithOAuth: mocks.social } } }));
vi.mock("sonner", () => ({ toast: { error: mocks.error, success: vi.fn() } }));
vi.mock("@/components/AuthCaptcha", () => ({ default: ({ onToken }: { onToken: (token: string) => void }) => <div>
  <button type="button" onClick={() => onToken("verified-token")}>Verify CAPTCHA</button>
  <button type="button" onClick={() => onToken("")}>Expire CAPTCHA</button>
</div> }));
import { Route } from "@/routes/auth";

function open() {
  const Page = Route.options.component as React.ComponentType;
  render(<Page />);
}
describe("CAPTCHA account request rules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.signIn.mockResolvedValue({ error: new Error("Invalid login") });
    mocks.signUp.mockResolvedValue({ data: { user: null }, error: null });
    mocks.otp.mockResolvedValue({ error: null });
    mocks.reset.mockResolvedValue({ error: null });
  });
  afterEach(cleanup);
  it("blocks submissions without verification, including direct form submission", async () => {
    open();
    await screen.findByRole("button", { name: "Verify CAPTCHA" });
    const submit = screen.getByRole("button", { name: "Sign in" });
    expect(submit).toBeDisabled();
    fireEvent.submit(submit.closest("form")!);
    expect(mocks.signIn).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledWith("Complete the security check.");
  });
  it("passes verification to password sign-in and consumes it even after failure", async () => {
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Verify CAPTCHA" }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "customer@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password123" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(mocks.signIn).toHaveBeenCalledWith({ email: "customer@example.com", password: "password123", options: { captchaToken: "verified-token" } }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Sign in" })).toBeDisabled());
  });
  it("expiry invalidates verification", async () => {
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Verify CAPTCHA" }));
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Expire CAPTCHA" }));
    expect(screen.getByRole("button", { name: "Sign in" })).toBeDisabled();
  });
  it.each([
    ["New customer? Sign up", "Sign up", mocks.signUp],
    ["Sign in with email link", "Send link", mocks.otp],
    ["Forgot password?", "Send link", mocks.reset],
  ] as const)("passes a fresh token for %s", async (modeButton, submitName, request) => {
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Verify CAPTCHA" }));
    fireEvent.click(screen.getByRole("button", { name: modeButton }));
    expect(screen.getByRole("button", { name: submitName })).toBeDisabled();
    fireEvent.click(await screen.findByRole("button", { name: "Verify CAPTCHA" }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "customer@example.com" } });
    if (submitName === "Sign up") {
      fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Customer" } });
      fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password123" } });
    }
    fireEvent.click(screen.getByRole("button", { name: submitName }));
    await waitFor(() => expect(request).toHaveBeenCalled());
    const options = submitName === "Sign up" || modeButton === "Sign in with email link"
      ? request.mock.calls[0]?.[0].options : request.mock.calls[0]?.[1];
    expect(options).toMatchObject({ captchaToken: "verified-token" });
  });
});