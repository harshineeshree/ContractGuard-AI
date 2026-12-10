import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSupabaseMock } from "../test/supabaseMock";

const mocks = vi.hoisted(() => ({
  supabase: null as unknown as ReturnType<typeof import("../test/supabaseMock").createSupabaseMock>,
  googleEnabled: false,
}));

vi.mock("../lib/supabase", () => ({
  get supabase() {
    return mocks.supabase.client;
  },
  isGoogleEnabled: () => Promise.resolve(mocks.googleEnabled),
}));

const { AuthPage } = await import("./AuthPage");

beforeEach(() => {
  mocks.supabase = createSupabaseMock();
  mocks.googleEnabled = false;
});

const renderPage = (props: Partial<Parameters<typeof AuthPage>[0]> = {}) =>
  render(<AuthPage recovery={false} notice={null} onRecoveryDone={() => {}} {...props} />);

const user = () => userEvent.setup();

describe("AuthPage: sign in", () => {
  it("opens on the Sign in tab", () => {
    renderPage();
    expect(screen.getByRole("tab", { name: "Sign in" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
  });

  it("checks the fields before calling Supabase", async () => {
    renderPage();
    await user().click(screen.getByRole("button", { name: "Sign in" }));

    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Enter a valid email address.");
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription("Enter your password.");
    expect(mocks.supabase.auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("clears a field's error as soon as it's edited", async () => {
    const u = user();
    renderPage();
    await u.click(screen.getByRole("button", { name: "Sign in" }));
    await u.type(screen.getByLabelText("Email"), "a");
    expect(screen.getByLabelText("Email")).not.toHaveAttribute("aria-invalid");
  });

  it("signs in with the trimmed email", async () => {
    const u = user();
    renderPage();
    await u.type(screen.getByLabelText("Email"), "  reviewer@example.com ");
    await u.type(screen.getByLabelText("Password"), "Secret123");
    await u.click(screen.getByRole("button", { name: "Sign in" }));

    expect(mocks.supabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: "reviewer@example.com",
      password: "Secret123",
    });
  });

  it("explains wrong credentials in plain words", async () => {
    mocks.supabase.auth.signInWithPassword.mockResolvedValueOnce({
      data: {},
      error: { code: "invalid_credentials", message: "Invalid login credentials" },
    });
    const u = user();
    renderPage();
    await u.type(screen.getByLabelText("Email"), "reviewer@example.com");
    await u.type(screen.getByLabelText("Password"), "wrong");
    await u.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("don't match an account");
    expect(screen.queryByRole("button", { name: "Send the link again" })).toBeNull();
  });

  it("shows a busy button while signing in", async () => {
    let finish!: () => void;
    mocks.supabase.auth.signInWithPassword.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = () => resolve({ data: {}, error: null });
      })
    );
    const u = user();
    renderPage();
    await u.type(screen.getByLabelText("Email"), "reviewer@example.com");
    await u.type(screen.getByLabelText("Password"), "Secret123");
    await u.click(screen.getByRole("button", { name: "Sign in" }));

    expect(screen.getByRole("button", { name: "Signing in…" })).toBeDisabled();
    finish();
    await waitFor(() => expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled());
  });

  describe("with an email that isn't confirmed yet", () => {
    const signInUnconfirmed = async (u: ReturnType<typeof user>) => {
      mocks.supabase.auth.signInWithPassword.mockResolvedValueOnce({
        data: {},
        error: { code: "email_not_confirmed", message: "Email not confirmed" },
      });
      renderPage();
      await u.type(screen.getByLabelText("Email"), " ada@example.com ");
      await u.type(screen.getByLabelText("Password"), "Analytical1");
      await u.click(screen.getByRole("button", { name: "Sign in" }));
      expect(await screen.findByRole("alert")).toHaveTextContent("Confirm your email first");
    };

    it("sends the confirmation link again to the typed email", async () => {
      const u = user();
      await signInUnconfirmed(u);
      await u.click(screen.getByRole("button", { name: "Send the link again" }));

      expect(mocks.supabase.auth.resend).toHaveBeenCalledWith({
        type: "signup",
        email: "ada@example.com",
        options: { emailRedirectTo: `${window.location.origin}/` },
      });
      expect(await screen.findByRole("status")).toHaveTextContent(
        "A new link is on its way to ada@example.com"
      );
    });

    it("explains when the link was sent too recently", async () => {
      mocks.supabase.auth.resend.mockResolvedValueOnce({
        data: {},
        error: { code: "over_email_send_rate_limit", message: "email rate limit exceeded" },
      });
      const u = user();
      await signInUnconfirmed(u);
      await u.click(screen.getByRole("button", { name: "Send the link again" }));

      await waitFor(() =>
        expect(screen.getAllByRole("alert").at(-1)).toHaveTextContent("Too many attempts")
      );
      expect(screen.queryByRole("status")).toBeNull();
    });

    it("hides the offer once the email is changed", async () => {
      const u = user();
      await signInUnconfirmed(u);
      await u.type(screen.getByLabelText("Email"), "x");
      expect(screen.queryByRole("button", { name: "Send the link again" })).toBeNull();
    });
  });

  it("shows a notice passed in by the app", () => {
    renderPage({ notice: "Your session has expired. Sign in again to continue." });
    expect(screen.getByRole("alert")).toHaveTextContent("Your session has expired");
  });
});

describe("AuthPage: create account", () => {
  it("ticks password rules off as they're met", async () => {
    const u = user();
    renderPage();
    await u.click(screen.getByRole("tab", { name: "Create account" }));
    expect(screen.getByRole("tabpanel", { name: "Create account" })).toBeInTheDocument();

    await u.type(screen.getByLabelText("Password"), "abcdefgh");
    const rules = screen.getAllByRole("listitem");
    expect(rules[0]).toHaveTextContent("Done: 8+ characters");
    expect(rules[1]).toHaveTextContent("Not yet: A number");
  });

  it("refuses a weak password", async () => {
    const u = user();
    renderPage();
    await u.click(screen.getByRole("tab", { name: "Create account" }));
    await u.type(screen.getByLabelText("Full name"), "Ada");
    await u.type(screen.getByLabelText("Email"), "ada@example.com");
    await u.type(screen.getByLabelText("Password"), "weak");
    await u.click(screen.getByRole("button", { name: "Create account" }));

    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription(
      "Your password doesn't meet the rules below."
    );
    expect(mocks.supabase.auth.signUp).not.toHaveBeenCalled();
  });

  it("creates the account and asks the user to confirm their email", async () => {
    const u = user();
    renderPage();
    await u.click(screen.getByRole("tab", { name: "Create account" }));
    await u.type(screen.getByLabelText("Full name"), " Ada Lovelace ");
    await u.type(screen.getByLabelText("Email"), "ada@example.com");
    await u.type(screen.getByLabelText("Password"), "Analytical1");
    await u.click(screen.getByRole("button", { name: "Create account" }));

    expect(mocks.supabase.auth.signUp).toHaveBeenCalledWith({
      email: "ada@example.com",
      password: "Analytical1",
      options: {
        emailRedirectTo: `${window.location.origin}/`,
        data: { full_name: "Ada Lovelace" },
      },
    });
    expect(await screen.findByRole("heading", { name: "Check your email" })).toBeInTheDocument();
    expect(screen.getByText("ada@example.com")).toBeInTheDocument();

    await u.click(screen.getByRole("button", { name: "Use a different email" }));
    expect(screen.getByRole("heading", { name: "Create your account" })).toBeInTheDocument();
  });

  it("can send the confirmation link again", async () => {
    const u = user();
    renderPage();
    await u.click(screen.getByRole("tab", { name: "Create account" }));
    await u.type(screen.getByLabelText("Full name"), "Ada");
    await u.type(screen.getByLabelText("Email"), "ada@example.com");
    await u.type(screen.getByLabelText("Password"), "Analytical1");
    await u.click(screen.getByRole("button", { name: "Create account" }));
    await u.click(await screen.findByRole("button", { name: "Send the link again" }));

    expect(mocks.supabase.auth.resend).toHaveBeenCalledWith({
      type: "signup",
      email: "ada@example.com",
      options: { emailRedirectTo: `${window.location.origin}/` },
    });
    expect(await screen.findByRole("status")).toHaveTextContent("A new link is on its way");
  });

  it("explains an existing account", async () => {
    mocks.supabase.auth.signUp.mockResolvedValueOnce({
      data: { session: null },
      error: { code: "user_already_exists" },
    });
    const u = user();
    renderPage();
    await u.click(screen.getByRole("tab", { name: "Create account" }));
    await u.type(screen.getByLabelText("Full name"), "Ada");
    await u.type(screen.getByLabelText("Email"), "ada@example.com");
    await u.type(screen.getByLabelText("Password"), "Analytical1");
    await u.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("already exists");
  });
});

describe("AuthPage: password reset", () => {
  it("sends a reset link and goes back to sign in", async () => {
    const u = user();
    renderPage();
    await u.click(screen.getByRole("button", { name: "Forgot password?" }));
    expect(screen.queryByRole("tablist")).toBeNull();

    await u.type(screen.getByLabelText("Email"), "ada@example.com");
    await u.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(mocks.supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith("ada@example.com", {
      redirectTo: `${window.location.origin}/`,
    });
    expect(await screen.findByRole("status")).toHaveTextContent("a reset link is on its way");

    await u.click(screen.getByRole("button", { name: "Back to sign in" }));
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
  });

  it("sets a new password from the reset link", async () => {
    const onRecoveryDone = vi.fn();
    const u = user();
    renderPage({ recovery: true, onRecoveryDone });
    expect(screen.getByRole("heading", { name: "Choose a new password" })).toBeInTheDocument();

    await u.type(screen.getByLabelText("New password"), "Fresh1234");
    await u.click(screen.getByRole("button", { name: "Save new password" }));

    expect(mocks.supabase.auth.updateUser).toHaveBeenCalledWith({ password: "Fresh1234" });
    await waitFor(() => expect(onRecoveryDone).toHaveBeenCalledOnce());
  });
});

describe("AuthPage: Google", () => {
  it("hides Google until it's switched on in Supabase", async () => {
    renderPage();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Continue with Google" })).toBeNull());
  });

  it("starts Google sign-in when enabled", async () => {
    mocks.googleEnabled = true;
    renderPage();
    await user().click(await screen.findByRole("button", { name: "Continue with Google" }));

    expect(mocks.supabase.auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/` },
    });
  });
});
