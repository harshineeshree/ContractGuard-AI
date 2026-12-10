import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { jsonResponse, makeContract, SAMPLE_REPORT } from "../test/fixtures";
import { fakeSession } from "../test/supabaseMock";
import { Workspace } from "./Workspace";

const fetchMock = vi.fn<typeof fetch>();
const pdf = () => new File(["%PDF"], "msa.pdf", { type: "application/pdf" });

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const isAnalyze = (url: unknown) => String(url).endsWith("/contracts/analyze");

function setup() {
  const onSignOut = vi.fn();
  const onSessionExpired = vi.fn();
  render(<Workspace session={fakeSession()} onSignOut={onSignOut} onSessionExpired={onSessionExpired} />);
  return { onSignOut, onSessionExpired, u: userEvent.setup() };
}

const chooseFile = (u: ReturnType<typeof userEvent.setup>, file: File) =>
  u.upload(screen.getByLabelText(/Drag a file here/), file);

describe("Workspace", () => {
  it("loads the signed-in user's history with their token", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ contracts: [makeContract({ filename: "lease.pdf" })] }));
    setup();

    expect(await screen.findByText("lease.pdf")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/api/contracts", {
      headers: { Authorization: "Bearer token-123" },
    });
  });

  it("shows who is signed in and signs out", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ contracts: [] }));
    const { onSignOut, u } = setup();
    expect(screen.getByText("reviewer@example.com")).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Sign out" }));
    expect(onSignOut).toHaveBeenCalledOnce();
  });

  it("rejects an unsupported file before uploading", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ contracts: [] }));
    setup();
    // applyAccept: false acts like a drop, which skips the picker's file filter.
    const u = userEvent.setup({ applyAccept: false });
    await u.upload(screen.getByLabelText(/Drag a file here/), new File(["x"], "photo.png"));
    expect(await screen.findByRole("alert")).toHaveTextContent("This file type isn't supported");
    expect(screen.getByRole("button", { name: "Analyze contract" })).toBeDisabled();
  });

  it("analyzes a contract, shows the results and refreshes the history", async () => {
    let finish!: (response: Response) => void;
    fetchMock.mockImplementation((url) =>
      isAnalyze(url)
        ? new Promise((resolve) => {
            finish = resolve;
          })
        : Promise.resolve(jsonResponse({ contracts: [] }))
    );
    const { u } = setup();
    await chooseFile(u, pdf());
    await u.click(screen.getByRole("button", { name: "Analyze contract" }));

    expect(screen.getByText("Analyzing msa.pdf")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "How it works" })).toBeNull();

    finish(jsonResponse({ filename: "msa.pdf", report: SAMPLE_REPORT, saved: true }));

    expect(await screen.findByRole("heading", { name: "Analysis results" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Master Services Agreement" })).toBeInTheDocument();
    expect(screen.queryByText(/Not saved to your history/)).toBeNull();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
  });

  it("warns when the analysis worked but wasn't saved", async () => {
    fetchMock.mockImplementation((url) =>
      Promise.resolve(
        isAnalyze(url)
          ? jsonResponse({ filename: "msa.pdf", report: SAMPLE_REPORT, saved: false })
          : jsonResponse({ contracts: [] })
      )
    );
    const { u } = setup();
    await chooseFile(u, pdf());
    await u.click(screen.getByRole("button", { name: "Analyze contract" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Not saved to your history");
    await u.click(within(alert).getByRole("button", { name: "Dismiss error" }));
    expect(screen.queryByText("Not saved to your history")).toBeNull();
  });

  it("explains a server failure and lets the user retry", async () => {
    fetchMock.mockImplementation((url) =>
      Promise.resolve(isAnalyze(url) ? new Response("", { status: 502 }) : jsonResponse({ contracts: [] }))
    );
    const { u } = setup();
    await chooseFile(u, pdf());
    await u.click(screen.getByRole("button", { name: "Analyze contract" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Can't reach the analysis server");

    await u.click(within(alert).getByRole("button", { name: "Try again" }));
    await waitFor(() =>
      expect(fetchMock.mock.calls.filter(([url]) => isAnalyze(url))).toHaveLength(2)
    );
  });

  it("hands an expired session back to the app (history)", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 401));
    const { onSessionExpired } = setup();
    await waitFor(() => expect(onSessionExpired).toHaveBeenCalledOnce());
  });

  it("hands an expired session back to the app (analyze)", async () => {
    fetchMock.mockImplementation((url) =>
      Promise.resolve(isAnalyze(url) ? jsonResponse({}, 401) : jsonResponse({ contracts: [] }))
    );
    const { onSessionExpired, u } = setup();
    await chooseFile(u, pdf());
    await u.click(screen.getByRole("button", { name: "Analyze contract" }));
    await waitFor(() => expect(onSessionExpired).toHaveBeenCalledOnce());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows a retry when the history can't load", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, 500));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { u } = setup();

    const retry = await screen.findByRole("button", { name: "Try again" });
    fetchMock.mockResolvedValueOnce(jsonResponse({ contracts: [makeContract({ filename: "back.pdf" })] }));
    await u.click(retry);
    expect(await screen.findByText("back.pdf")).toBeInTheDocument();
  });
});
