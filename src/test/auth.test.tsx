import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ otp: vi.fn(), verifyOtp: vi.fn(), social: vi.fn(), navigate: vi.fn(), error: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (options: any) => ({ options }), useNavigate: () => mocks.navigate }));
vi.mock("@/lib/app-state", () => ({ useApp: () => ({ t: (_el: string, en: string) => en, session: null }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signInWithOtp: mocks.otp, verifyOtp: mocks.verifyOtp } } }));
vi.mock("@/integrations/lovable/index", () => ({ lovable: { auth: { signInWithOAuth: mocks.social } } }));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));
import { Route } from "@/routes/auth";

describe("Additional account sign-in", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.otp.mockResolvedValue({ error: null });
    mocks.verifyOtp.mockResolvedValue({ data: { session: {} }, error: null });
    mocks.social.mockResolvedValue({});
  });
  afterEach(cleanup);

  function renderPage() {
    const Page = Route.options.component as React.ComponentType;
    render(<Page />);
  }

  it("signs in with microsoft through the managed provider and public return page", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Continue with Microsoft" }));
    await waitFor(() => expect(mocks.social).toHaveBeenCalledWith("microsoft", { redirect_uri: `${window.location.origin}/auth` }));
  });

  it("offers no Apple sign-in option", () => {
    renderPage();
    expect(screen.queryByRole("button", { name: "Continue with Apple" })).toBeNull();
  });

  it("requests a passwordless link for an existing account without creating a new user", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Sign in with email link" }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "customer@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send link" }));
    await waitFor(() => expect(mocks.otp).toHaveBeenCalledWith({ email: "customer@example.com", options: { emailRedirectTo: `${window.location.origin}/auth`, shouldCreateUser: false } }));
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it("does not navigate when sending the email fails", async () => {
    mocks.otp.mockResolvedValue({ error: new Error("Email unavailable") });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Sign in with email link" }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "customer@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send link" }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("Email unavailable"));
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it("sends an SMS code to a normalized Greek mobile number and verifies it", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Sign in with SMS" }));
    fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "691 234 5678" } });
    fireEvent.click(screen.getByRole("button", { name: "Send SMS code" }));
    await waitFor(() => expect(mocks.otp).toHaveBeenCalledWith({ phone: "+306912345678", options: { channel: "sms" } }));
    fireEvent.change(screen.getByLabelText("SMS code"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify code" }));
    await waitFor(() => expect(mocks.verifyOtp).toHaveBeenCalledWith({ phone: "+306912345678", token: "123456", type: "sms" }));
  });

  it("accepts an international number in E.164 format", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Sign in with SMS" }));
    fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "+44 7700 900123" } });
    fireEvent.click(screen.getByRole("button", { name: "Send SMS code" }));
    await waitFor(() => expect(mocks.otp).toHaveBeenCalledWith({ phone: "+447700900123", options: { channel: "sms" } }));
  });

  it("rejects an invalid phone number without requesting a code", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Sign in with SMS" }));
    fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "123" } });
    fireEvent.click(screen.getByRole("button", { name: "Send SMS code" }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("Enter a valid mobile number, e.g. 6912345678 or +306912345678."));
    expect(mocks.otp).not.toHaveBeenCalled();
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });
});
