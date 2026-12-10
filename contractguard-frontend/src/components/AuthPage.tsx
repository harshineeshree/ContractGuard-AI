import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { isGoogleEnabled, supabase } from "../lib/supabase";
import { authErrorMessage, isEmailNotConfirmed } from "../lib/authMessages";
import { isValidEmail, PASSWORD_RULES, passwordIsStrong, returnUrl } from "../lib/authRules";
import {
  Alert,
  BrandMark,
  Button,
  Checklist,
  Highlight,
  panelId,
  PasswordField,
  Sheet,
  SignHere,
  tabId,
  Tabs,
  TextField,
} from "../design-system";

type View = "signin" | "signup" | "forgot" | "recovery";

interface AuthPageProps {
  // True after the user opened a password reset link.
  recovery: boolean;
  // A message to show on arrival, for example an expired link.
  notice: string | null;
  onRecoveryDone: () => void;
}

const TAB_PREFIX = "auth";

export function AuthPage({ recovery, notice, onRecoveryDone }: AuthPageProps) {
  const [view, setView] = useState<View>(recovery ? "recovery" : "signin");
  const [googleReady, setGoogleReady] = useState(false);

  useEffect(() => {
    isGoogleEnabled().then(setGoogleReady);
  }, []);

  const showTabs = view === "signin" || view === "signup";

  const form =
    view === "signin" ? (
      <SignInForm googleReady={googleReady} onForgot={() => setView("forgot")} />
    ) : view === "signup" ? (
      <SignUpForm googleReady={googleReady} />
    ) : view === "forgot" ? (
      <ForgotForm onBack={() => setView("signin")} />
    ) : (
      <RecoveryForm onDone={onRecoveryDone} />
    );

  return (
    <div className="auth">
      <div className="auth-side ds-enter">
        <div className="auth-brand">
          <BrandMark />
          <div>
            <p className="brand-name">ContractGuard AI</p>
            <p className="brand-tagline">Contract intelligence and compliance</p>
          </div>
        </div>
        <h1 className="auth-title">
          Know what you're <Highlight sweep>signing</Highlight> before you sign.
        </h1>
        <p className="auth-lede">
          Sign in to review your contracts, check renewal deadlines and see the clauses that are
          missing. Your history is private: only you can see it.
        </p>
      </div>

      <Sheet as="section" elevation="raised" padding="lg" className="auth-paper" enter stagger={1}>
        {notice && (
          <Alert tone="danger" variant="inline" className="auth-notice">
            {notice}
          </Alert>
        )}

        {showTabs && (
          <Tabs
            className="auth-tabs"
            label="Account"
            idPrefix={TAB_PREFIX}
            items={[
              { value: "signin", label: "Sign in" },
              { value: "signup", label: "Create account" },
            ]}
            value={view}
            onChange={(next) => setView(next)}
          />
        )}

        {/* Keyed by view so each form arrives with the same short rise. */}
        <div
          key={view}
          className="auth-view ds-enter-fast"
          {...(showTabs
            ? {
                role: "tabpanel",
                id: panelId(TAB_PREFIX, view),
                "aria-labelledby": tabId(TAB_PREFIX, view),
              }
            : {})}
        >
          {form}
        </div>
      </Sheet>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

function PasswordRules({ value }: { value: string }) {
  return (
    <Checklist
      label="Password rules"
      items={PASSWORD_RULES.map((rule) => ({ id: rule.id, label: rule.label, done: rule.test(value) }))}
    />
  );
}

function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <SignHere>
      <Button type="submit" variant="primary" size="lg" block loading={busy}>
        {children}
      </Button>
    </SignHere>
  );
}

function FormMessage({ error, success }: { error: string; success: string }) {
  if (error)
    return (
      <Alert tone="danger" variant="inline" className="auth-message">
        {error}
      </Alert>
    );
  if (success)
    return (
      <Alert tone="success" variant="inline" className="auth-message">
        {success}
      </Alert>
    );
  return null;
}

function FormHeading({ title, sub }: { title: string; sub: ReactNode }) {
  return (
    <>
      <h2 className="auth-heading">{title}</h2>
      <p className="auth-sub">{sub}</p>
    </>
  );
}

// Sends the sign-up confirmation link again, for an account that hasn't
// opened it yet (lost in spam, or expired).
function ResendConfirmation({ email }: { email: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const resend = async () => {
    if (!supabase) return;
    setBusy(true);
    setError("");
    setSent(false);
    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: returnUrl() },
    });
    setBusy(false);

    if (resendError) setError(authErrorMessage(resendError));
    else setSent(true);
  };

  return (
    <div className="auth-resend">
      <p className="auth-resend__ask">
        Didn't get the email?{" "}
        <Button variant="link" onClick={resend} loading={busy}>
          Send the link again
        </Button>
      </p>
      <FormMessage
        error={error}
        success={
          sent
            ? `A new link is on its way to ${email}. If it isn't there in a few minutes, check your spam folder.`
            : ""
        }
      />
    </div>
  );
}

function GoogleButton({ onError }: { onError: (message: string) => void }) {
  const [busy, setBusy] = useState(false);

  const signInWithGoogle = async () => {
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: returnUrl() },
    });
    // On success the browser leaves for Google, so only errors land here.
    if (error) {
      setBusy(false);
      onError(authErrorMessage(error));
    }
  };

  return (
    <>
      <div className="auth-divider">
        <span>or</span>
      </div>
      <Button variant="outline" size="lg" block onClick={signInWithGoogle} loading={busy} icon={<GoogleLogo />}>
        Continue with Google
      </Button>
    </>
  );
}

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Forms
// ---------------------------------------------------------------------------

function SignInForm({ googleReady, onForgot }: { googleReady: boolean; onForgot: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  // The email to offer a new confirmation link for, after that sign-in error.
  const [unconfirmed, setUnconfirmed] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const next = {
      email: isValidEmail(email) ? undefined : "Enter a valid email address.",
      password: password ? undefined : "Enter your password.",
    };
    setErrors(next);
    setMessage("");
    setUnconfirmed("");
    if (next.email || next.password || !supabase) return;

    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    // On success the app switches to the workspace by itself.
    if (error) {
      setMessage(authErrorMessage(error));
      if (isEmailNotConfirmed(error)) setUnconfirmed(email.trim());
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <FormHeading title="Welcome back" sub="Sign in to see your contracts." />

      <TextField
        label="Email"
        type="email"
        value={email}
        onChange={(v) => {
          setEmail(v);
          setErrors((e) => ({ ...e, email: undefined }));
          setUnconfirmed("");
        }}
        error={errors.email}
        autoComplete="email"
      />
      <PasswordField
        label="Password"
        value={password}
        onChange={(v) => {
          setPassword(v);
          setErrors((e) => ({ ...e, password: undefined }));
        }}
        error={errors.password}
        autoComplete="current-password"
      />

      <div className="auth-row">
        <Button variant="link" onClick={onForgot}>
          Forgot password?
        </Button>
      </div>

      <SubmitButton busy={busy}>{busy ? "Signing in…" : "Sign in"}</SubmitButton>
      <FormMessage error={message} success="" />
      {unconfirmed && <ResendConfirmation key={unconfirmed} email={unconfirmed} />}

      {googleReady && <GoogleButton onError={setMessage} />}
    </form>
  );
}

function SignUpForm({ googleReady }: { googleReady: boolean }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const next = {
      name: name.trim() ? undefined : "Enter your name.",
      email: isValidEmail(email) ? undefined : "Enter a valid email address.",
      password: passwordIsStrong(password) ? undefined : "Your password doesn't meet the rules below.",
    };
    setErrors(next);
    setError("");
    if (next.name || next.email || next.password || !supabase) return;

    setBusy(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: returnUrl(),
        data: { full_name: name.trim() },
      },
    });
    setBusy(false);

    if (signUpError) {
      setError(authErrorMessage(signUpError));
      return;
    }

    // With email confirmation on, there is no session until the link is opened.
    if (!data.session) setSentTo(email.trim());
  };

  if (sentTo) {
    return (
      <div className="auth-sent ds-enter-fast">
        <FormHeading
          title="Check your email"
          sub={
            <>
              We sent a confirmation link to <strong>{sentTo}</strong>. Open it on this device to
              finish creating your account. If you already have an account, sign in instead.
            </>
          }
        />
        <ResendConfirmation email={sentTo} />
        <Button variant="link" onClick={() => setSentTo("")}>
          Use a different email
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      <FormHeading
        title="Create your account"
        sub="Takes a minute. Your analyses are saved to a private history."
      />

      <TextField
        label="Full name"
        value={name}
        onChange={(v) => {
          setName(v);
          setErrors((e) => ({ ...e, name: undefined }));
        }}
        error={errors.name}
        autoComplete="name"
      />
      <TextField
        label="Email"
        type="email"
        value={email}
        onChange={(v) => {
          setEmail(v);
          setErrors((e) => ({ ...e, email: undefined }));
        }}
        error={errors.email}
        autoComplete="email"
      />
      <PasswordField
        label="Password"
        value={password}
        onChange={(v) => {
          setPassword(v);
          setErrors((e) => ({ ...e, password: undefined }));
        }}
        error={errors.password}
        autoComplete="new-password"
      />
      <PasswordRules value={password} />

      <SubmitButton busy={busy}>{busy ? "Creating account…" : "Create account"}</SubmitButton>
      <FormMessage error={error} success="" />

      {googleReady && <GoogleButton onError={setError} />}
    </form>
  );
}

function ForgotForm({ onBack }: { onBack: () => void }) {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = isValidEmail(email) ? "" : "Enter a valid email address.";
    setEmailError(problem);
    setError("");
    setSuccess("");
    if (problem || !supabase) return;

    setBusy(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: returnUrl(),
    });
    setBusy(false);

    if (resetError) setError(authErrorMessage(resetError));
    else setSuccess("If that email has an account, a reset link is on its way. Open it on this device.");
  };

  return (
    <form onSubmit={submit} noValidate>
      <FormHeading title="Reset your password" sub="Enter your email and we'll send a reset link." />

      <TextField
        label="Email"
        type="email"
        value={email}
        onChange={(v) => {
          setEmail(v);
          setEmailError("");
        }}
        error={emailError}
        autoComplete="email"
      />

      <SubmitButton busy={busy}>{busy ? "Sending…" : "Send reset link"}</SubmitButton>
      <FormMessage error={error} success={success} />

      <p className="auth-foot">
        <Button variant="link" onClick={onBack}>
          Back to sign in
        </Button>
      </p>
    </form>
  );
}

function RecoveryForm({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = passwordIsStrong(password) ? "" : "Your password doesn't meet the rules below.";
    setPasswordError(problem);
    setError("");
    if (problem || !supabase) return;

    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);

    if (updateError) setError(authErrorMessage(updateError));
    else onDone();
  };

  return (
    <form onSubmit={submit} noValidate>
      <FormHeading
        title="Choose a new password"
        sub="You're signed in from the reset link. Set a new password to continue."
      />

      <PasswordField
        label="New password"
        value={password}
        onChange={(v) => {
          setPassword(v);
          setPasswordError("");
        }}
        error={passwordError}
        autoComplete="new-password"
      />
      <PasswordRules value={password} />

      <SubmitButton busy={busy}>{busy ? "Saving…" : "Save new password"}</SubmitButton>
      <FormMessage error={error} success="" />
    </form>
  );
}
