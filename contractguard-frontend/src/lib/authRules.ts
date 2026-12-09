// Checks run in the browser before anything is sent to Supabase.

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

export const isValidEmail = (value: string) => EMAIL_PATTERN.test(value.trim());

export const PASSWORD_RULES = [
  { id: "len", label: "8+ characters", test: (v: string) => v.length >= 8 },
  { id: "num", label: "A number", test: (v: string) => /\d/.test(v) },
  {
    id: "mix",
    label: "Upper and lower case",
    test: (v: string) => /[a-z]/.test(v) && /[A-Z]/.test(v),
  },
] as const;

export const passwordIsStrong = (value: string) => PASSWORD_RULES.every((rule) => rule.test(value));

// Where Supabase sends people back to after email links and Google.
export const returnUrl = () => `${window.location.origin}${window.location.pathname}`;
