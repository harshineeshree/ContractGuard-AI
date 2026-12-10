// A stand-in for the Supabase client, so tests never reach a real project.
import { vi } from "vitest";

type Listener = (event: string, session: unknown) => void;

// What the mocked auth calls resolve to: { data, error }.
type Result = { data: Record<string, unknown>; error: unknown };
const ok = (data: Record<string, unknown>): Result => ({ data, error: null });

export function createSupabaseMock() {
  const listeners: Listener[] = [];

  const auth = {
    getSession: vi.fn(async () => ({ data: { session: null as unknown }, error: null })),
    onAuthStateChange: vi.fn((listener: Listener) => {
      listeners.push(listener);
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    }),
    signInWithPassword: vi.fn<(credentials: unknown) => Promise<Result>>(async () => ok({})),
    signUp: vi.fn<(input: unknown) => Promise<Result>>(async () => ok({ session: null })),
    signInWithOAuth: vi.fn<(input: unknown) => Promise<Result>>(async () => ok({})),
    resetPasswordForEmail: vi.fn<(email: string, options: unknown) => Promise<Result>>(async () => ok({})),
    resend: vi.fn<(input: unknown) => Promise<Result>>(async () => ok({})),
    updateUser: vi.fn<(attributes: unknown) => Promise<Result>>(async () => ok({})),
    signOut: vi.fn(async () => ({ error: null })),
  };

  // Plays an auth event to everything that subscribed.
  const emit = (event: string, session: unknown) => listeners.forEach((listener) => listener(event, session));

  return { client: { auth }, auth, emit };
}

export const fakeSession = (overrides: Record<string, unknown> = {}) =>
  ({
    access_token: "token-123",
    user: { id: "user-1", email: "reviewer@example.com" },
    ...overrides,
  }) as unknown as import("@supabase/supabase-js").Session;
