import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { makeContract } from "../test/fixtures";
import { HistoryTable, PAGE_SIZE } from "./HistoryTable";

const contracts = [
  makeContract({ id: "1", filename: "C:\\uploads\\old-lease.pdf", contract_type: "Lease", risk_level: "Medium", created_at: "2026-01-01T00:00:00Z" }),
  makeContract({ id: "2", filename: "/srv/new-msa.docx", contract_type: "Master Services Agreement", risk_level: "High", parties: "Initech", created_at: "2026-03-01T00:00:00Z" }),
  makeContract({ id: "3", filename: "nda.txt", contract_type: "NDA", risk_level: "Low", expiration_date: null, created_at: "2026-02-01T00:00:00Z" }),
];

const rows = () => screen.getAllByRole("row").slice(1);

function setup(props: Partial<Parameters<typeof HistoryTable>[0]> = {}) {
  const onRetry = vi.fn();
  render(<HistoryTable contracts={contracts} loading={false} error={false} onRetry={onRetry} {...props} />);
  return { onRetry };
}

describe("HistoryTable", () => {
  it("lists contracts newest first with file names only", () => {
    setup();
    const names = rows().map((row) => within(row).getAllByRole("cell")[0].textContent);
    expect(names).toEqual(["new-msa.docx", "nda.txt", "old-lease.pdf"]);
    expect(screen.queryByText(/uploads/)).toBeNull();
  });

  it("summarises the history in the subtitle", () => {
    setup();
    expect(screen.getByText("3 contracts analyzed, 1 rated high risk. Only you can see them.")).toBeInTheDocument();
  });

  it("shows a dash for missing values and a stamp for each risk", () => {
    setup();
    const nda = rows()[1];
    expect(within(nda).getByText("—")).toBeInTheDocument();
    expect(within(nda).getByText("Low")).toHaveClass("ds-badge--low");
  });

  it("searches file names, types and parties", async () => {
    setup();
    await userEvent.type(screen.getByLabelText("Search"), "initech");
    expect(rows()).toHaveLength(1);
    expect(screen.getByText("1 of 3 match")).toBeInTheDocument();
  });

  it("filters by risk level and hides empty levels", async () => {
    setup();
    const filters = screen.getByRole("group", { name: "Risk level" });
    expect(within(filters).queryByRole("button", { name: /Not assessed/ })).toBeNull();

    await userEvent.click(within(filters).getByRole("button", { name: "High 1" }));
    expect(rows()).toHaveLength(1);
    expect(within(rows()[0]).getByText("new-msa.docx")).toBeInTheDocument();
  });

  it("offers to clear filters when nothing matches", async () => {
    setup();
    await userEvent.type(screen.getByLabelText("Search"), "zzz");
    expect(screen.getByText("Nothing in your history matches these filters.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(rows()).toHaveLength(3);
    expect(screen.getByLabelText("Search")).toHaveValue("");
  });

  it("pages long histories", async () => {
    const many = Array.from({ length: PAGE_SIZE + 3 }, (_, i) =>
      makeContract({ id: `m${i}`, filename: `file-${i}.pdf`, created_at: new Date(2026, 0, i + 1).toISOString() })
    );
    setup({ contracts: many });
    expect(rows()).toHaveLength(PAGE_SIZE);
    expect(screen.getByText(`Showing ${PAGE_SIZE} of ${PAGE_SIZE + 3}`)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Show 3 more" }));
    expect(rows()).toHaveLength(PAGE_SIZE + 3);
    expect(screen.queryByRole("button", { name: /more/ })).toBeNull();
  });

  it("shows a busy state while loading, without filters or Refresh", () => {
    setup({ loading: true });
    expect(screen.getByText("Loading your history…")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Refresh" })).toBeNull();
    expect(screen.queryByLabelText("Search")).toBeNull();
  });

  it("explains a failed load and retries", async () => {
    const { onRetry } = setup({ error: true });
    expect(screen.getByText(/couldn't be loaded/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("guides a new user with an empty history", () => {
    setup({ contracts: [] });
    expect(screen.getByText("No contracts analyzed yet. Upload one above and it will appear here.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("refreshes on request", async () => {
    const { onRetry } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
