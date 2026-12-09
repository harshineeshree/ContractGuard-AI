import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AnalyzingPanel, ErrorBanner } from "./StatusPanels";

describe("ErrorBanner", () => {
  const error = { title: "Can't reach the analysis server", detail: "Check the backend." };

  it("announces the problem and offers recovery", async () => {
    const onRetry = vi.fn();
    const onDismiss = vi.fn();
    render(<ErrorBanner error={error} onRetry={onRetry} onDismiss={onDismiss} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Can't reach the analysis server");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await userEvent.click(screen.getByRole("button", { name: "Dismiss error" }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it("leaves out Try again when there's nothing to retry", () => {
    render(<ErrorBanner error={error} onDismiss={() => {}} />);
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });
});

describe("AnalyzingPanel", () => {
  it("shows progress for the file being analyzed", () => {
    render(<AnalyzingPanel fileName="msa.pdf" />);
    expect(screen.getByText("Analyzing msa.pdf")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Analyzing msa.pdf" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });
});
