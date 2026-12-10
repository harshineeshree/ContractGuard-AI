import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { jsonResponse } from "./test/fixtures";
import { createSupabaseMock, fakeSession } from "./test/supabaseMock";

const mocks = vi.hoisted(() => ({
  supabase: null as null | ReturnType<typeof import("./test/supabaseMock").createSupabaseMock>,
}));

vi.mock("./lib/supabase", () => ({
  get supabase() {
    return mocks.supabase?.client ?? null;
  },
  isGoogleEnabled: () => Promise.resolve(false),
}));

const { default: App } = await import("./App");

beforeEach(() => {
  mocks.supabase = createSupabaseMock();
  vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ contracts: [] })));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("App", () => {
  it("explains missing Supabase settings", () => {
    mocks.supabase = null;
    render(<App />);
    expect(screen.getByRole("heading", { name: "Sign-in isn't set up" })).toBeInTheDocument();
  });

  it("shows the sign-in page when nobody is signed in", async () => {
    render(<App />);
    expect(screen.getByText("Loading…")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
  });

  it("opens the workspace for a signed-in user", async () => {
    mocks.supabase!.auth.getSession.mockResolvedValueOnce({ data: { session: fakeSession() }, error: null });
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Upload a contract" })).toBeInTheDocument();
    expect(screen.getByText("reviewer@example.com")).toBeInTheDocument();
  });

  it("switches views as the user signs in and out", async () => {
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome back" });

    act(() => mocks.supabase!.emit("SIGNED_IN", fakeSession()));
    expect(await screen.findByRole("heading", { name: "Upload a contract" })).toBeInTheDocument();

    act(() => mocks.supabase!.emit("SIGNED_OUT", null));
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
  });

  it("asks for a new password after a reset link", async () => {
    render(<App />);
    await screen.findByRole("heading", { name: "Welcome back" });

    act(() => mocks.supabase!.emit("PASSWORD_RECOVERY", fakeSession()));
    expect(await screen.findByRole("heading", { name: "Choose a new password" })).toBeInTheDocument();
  });

  it("signs out and explains why when the session expires", async () => {
    mocks.supabase!.auth.getSession.mockResolvedValueOnce({ data: { session: fakeSession() }, error: null });
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({}, 401)));
    render(<App />);

    await vi.waitFor(() => expect(mocks.supabase!.auth.signOut).toHaveBeenCalled());
    act(() => mocks.supabase!.emit("SIGNED_OUT", null));
    expect(await screen.findByRole("alert")).toHaveTextContent("Your session has expired");
  });
});
