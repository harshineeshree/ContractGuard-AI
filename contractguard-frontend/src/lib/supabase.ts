import { createClient } from "@supabase/supabase-js";

// Set in contractguard-frontend/.env.local for local work, and in the
// Vercel dashboard for the live site.
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as
  | string
  | undefined;

// The publishable key is meant for browsers. It is safe here because the
// database's row level security only lets each signed-in user reach their
// own rows. Never put the secret (service role) key in the frontend.
export const supabase =
  SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: {
          flowType: "pkce",
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null;

export { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY };

// Asks Supabase which sign-in providers are switched on, so the Google
// button is only shown once Google is set up in the Supabase dashboard.
export async function isGoogleEnabled(): Promise<boolean> {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return false;

  try {
    const response = await fetch(`${SUPABASE_URL.replace(/\/+$/, "")}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
    });
    if (!response.ok) return false;
    const settings = await response.json();
    return Boolean(settings?.external?.google);
  } catch {
    return false;
  }
}
