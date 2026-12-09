import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { UploadCard } from "./UploadCard";

const pdf = new File(["%PDF"], "msa.pdf", { type: "application/pdf" });

function setup(props: Partial<Parameters<typeof UploadCard>[0]> = {}) {
  const onSelect = vi.fn();
  const onAnalyze = vi.fn();
  render(<UploadCard file={null} loading={false} onSelect={onSelect} onAnalyze={onAnalyze} {...props} />);
  return { onSelect, onAnalyze };
}

describe("UploadCard", () => {
  it("starts with no file and a disabled Analyze button", () => {
    setup();
    expect(screen.getByRole("heading", { name: "Upload a contract" })).toBeInTheDocument();
    expect(screen.getByText("No file chosen yet.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Analyze contract" })).toBeDisabled();
    expect(screen.queryByText("START HERE")).toBeNull();
  });

  it("passes a browsed file up", async () => {
    const { onSelect } = setup();
    await userEvent.upload(screen.getByLabelText(/Drag a file here/), pdf);
    expect(onSelect).toHaveBeenCalledWith(pdf);
  });

  it("only offers PDF, DOCX and TXT in the file picker", () => {
    setup();
    expect(screen.getByLabelText(/Drag a file here/)).toHaveAttribute("accept", ".pdf,.docx,.txt");
  });

  it("accepts a dropped file and shows the drop hint while dragging", () => {
    const { onSelect } = setup();
    const zone = screen.getByText(/Drag a file here/).closest("label")!;

    fireEvent.dragEnter(zone, { dataTransfer: { files: [pdf] } });
    expect(screen.getByText("Drop the file to upload it")).toBeInTheDocument();
    expect(zone).toHaveClass("is-dragging");

    fireEvent.drop(zone, { dataTransfer: { files: [pdf] } });
    expect(onSelect).toHaveBeenCalledWith(pdf);
    expect(zone).not.toHaveClass("is-dragging");
  });

  it("ignores drops while analyzing", () => {
    const { onSelect } = setup({ file: pdf, loading: true });
    const zone = screen.getByText(/Drag a file here/).closest("label")!;
    fireEvent.drop(zone, { dataTransfer: { files: [pdf] } });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("shows the chosen file with its size and a remove button", async () => {
    const { onSelect, onAnalyze } = setup({ file: pdf });
    expect(screen.getByText("msa.pdf")).toBeInTheDocument();
    expect(screen.getByText("4 B")).toBeInTheDocument();
    expect(screen.getByText("START HERE")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Analyze contract" }));
    expect(onAnalyze).toHaveBeenCalledOnce();

    await userEvent.click(screen.getByRole("button", { name: "Remove msa.pdf" }));
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it("locks everything while analyzing", () => {
    setup({ file: pdf, loading: true });
    const analyze = screen.getByRole("button", { name: "Analyzing…" });
    expect(analyze).toBeDisabled();
    expect(analyze).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button", { name: "Remove msa.pdf" })).toBeDisabled();
    expect(screen.getByLabelText(/Drag a file here/)).toBeDisabled();
    expect(screen.queryByText("START HERE")).toBeNull();
  });
});
