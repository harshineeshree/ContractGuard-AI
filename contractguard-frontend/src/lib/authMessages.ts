// Plain-language messages for Supabase Auth errors.

interface AuthErrorLike {
  message?: string;
  code?: string;
  status?: number;
}

// True when sign-in failed only because the confirmation link wasn't opened.
export function isEmailNotConfirmed(error: AuthErrorLike | null | undefined): boolean {
  return (
    error?.code === "email_not_confirmed" ||
    (error?.message ?? "").toLowerCase().includes("email not confirmed")
  );
}

export function authErrorMessage(error: AuthErrorLike | null | undefined): string {
  const code = error?.code ?? "";
  const message = (error?.message ?? "").toLowerCase();

  if (code === "invalid_credentials" || message.includes("invalid login credentials")) {
    return "That email and password don't match an account. Check them and try again.";
  }

  if (isEmailNotConfirmed(error)) {
    return "Confirm your email first: open the link we sent you, then sign in.";
  }

  if (code === "user_already_exists" || message.includes("already registered")) {
    return "An account with this email already exists. Sign in instead.";
  }

  if (code === "weak_password" || message.includes("password should")) {
    return "Choose a stronger password: at least 8 characters with a number and both upper and lower case.";
  }

  if (code === "same_password") {
    return "Choose a password you haven't used for this account before.";
  }

  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    message.includes("rate limit")
  ) {
    return "Too many attempts in a short time. Wait a minute, then try again.";
  }

  if (code === "signup_disabled") {
    return "New accounts can't be created right now.";
  }

  if (message.includes("failed to fetch") || message.includes("network")) {
    return "Can't reach the sign-in service. Check your connection and try again.";
  }

  return "Something went wrong. Try again in a moment.";
}

// Errors Supabase puts in the address bar when an email link fails,
// for example when a confirmation or reset link has expired.
export function readLinkError(): string | null {
  const params = new URLSearchParams(
    `${window.location.search.slice(1)}&${window.location.hash.slice(1)}`
  );
  const code = params.get("error_code");
  const description = params.get("error_description");

  if (!code && !description) return null;

  if (code === "otp_expired" || (description ?? "").toLowerCase().includes("expired")) {
    return "That link has expired or was already used. Request a new one below.";
  }

  return "That sign-in link didn't work. Try again below.";
}

// Removes sign-in codes and errors from the address bar once handled.
export function cleanAuthParamsFromUrl() {
  const { search, hash } = window.location;
  const hasAuthParams = /(^|[?&#])(code|error|error_code|error_description|access_token)=/.test(
    `${search}${hash}`
  );

  if (hasAuthParams) {
    window.history.replaceState(null, "", window.location.pathname);
  }
}
