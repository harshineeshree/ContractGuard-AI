import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SAMPLE_REPORT } from "../test/fixtures";
import { Results } from "./Results";

describe("Results", () => {
  it("summarises the contract", () => {
    render(<Results report={SAMPLE_REPORT} fileName="msa.pdf" />);
    expect(screen.getByRole("heading", { name: "Analysis results" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Master Services Agreement" })).toBeInTheDocument();
    expect(screen.getByText("High risk")).toHaveClass("ds-badge--high");
    expect(screen.getByText("Active")).toHaveClass("status-pill");
    expect(screen.getByText("$5,000 · Monthly")).toBeInTheDocument();
    expect(
      screen.getByText(
        "This master services agreement is rated high risk, with 3 issues flagged, 1 of them high severity."
      )
    ).toBeInTheDocument();
  });

  it("shows the renewal alert", () => {
    render(<Results report={SAMPLE_REPORT} fileName="msa.pdf" />);
    const renewal = screen.getByRole("article", { name: "Deadline is within 30 days" });
    expect(renewal).toHaveClass("renewal-card--warning");
    expect(within(renewal).getByText("November 1, 2026")).toBeInTheDocument();
    expect(within(renewal).getByText("60 days")).toBeInTheDocument();
  });

  it("lists risks highest first, with evidence highlighted", () => {
    render(<Results report={SAMPLE_REPORT} fileName="msa.pdf" />);
    const risks = screen.getByRole("article", { name: /Risks found/ });
    const titles = within(risks).getAllByRole("heading", { level: 4 }).map((h) => h.textContent);
    expect(titles).toEqual(["Automatic renewal", "Missing limitation of liability", "Short termination window"]);
    expect(within(risks).getByText("This agreement renews automatically.")).toHaveClass("hl");
    expect(within(risks).getByText("1 high · 1 medium · 1 low. Highest severity first.")).toBeInTheDocument();
  });

  it("leaves out evidence the report didn't have", () => {
    render(<Results report={SAMPLE_REPORT} fileName="msa.pdf" />);
    expect(screen.getAllByText("Evidence from the contract")).toHaveLength(2);
  });

  it("suggests next steps", () => {
    render(<Results report={SAMPLE_REPORT} fileName="msa.pdf" />);
    const steps = within(screen.getByRole("article", { name: "Suggested next steps" })).getAllByRole("listitem");
    expect(steps[0]).toHaveTextContent("Add November 1, 2026 to your calendar");
  });

  it("celebrates a clean contract", () => {
    render(<Results report={"Contract Type:\nNDA\n\nOverall Risk Level:\nLow\n"} fileName="nda.txt" />);
    expect(screen.getByText("No contractual risks were detected in this document.")).toBeInTheDocument();
    expect(screen.queryByLabelText("What the severity levels mean")).toBeNull();
  });

  it("downloads the report as a text file named after the contract", async () => {
    const createObjectURL = vi.fn(() => "blob:report");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    render(<Results report={SAMPLE_REPORT} fileName="msa.final.pdf" />);
    await userEvent.click(screen.getByRole("button", { name: "Download report" }));

    expect(createObjectURL).toHaveBeenCalledOnce();
    const anchor = click.mock.contexts[0] as HTMLAnchorElement;
    expect(anchor.download).toBe("msa.final-contractguard-report.txt");
    vi.unstubAllGlobals();
  });

  it("keeps the raw report one click away", () => {
    render(<Results report={SAMPLE_REPORT} fileName="msa.pdf" />);
    expect(screen.getByText(/View the full text report/)).toBeInTheDocument();
    expect(screen.getByText(/CONTRACTGUARD AI/)).toBeInTheDocument();
  });
});
