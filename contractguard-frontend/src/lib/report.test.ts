import { describe, expect, it } from "vitest";
import { SAMPLE_REPORT } from "../test/fixtures";
import {
  fileNameOnly,
  formatDate,
  formatFileSize,
  isMissing,
  NOT_SPECIFIED,
  parseReport,
  toSeverity,
} from "./report";

describe("parseReport", () => {
  const parsed = parseReport(SAMPLE_REPORT);

  it("reads labelled fields, whatever their case", () => {
    expect(parsed.field("Contract Type")).toBe("Master Services Agreement");
    expect(parsed.field("parties")).toBe("Acme Corp and Globex Ltd");
    expect(parsed.field("Renewal Deadline")).toBe("November 1, 2026");
  });

  it("returns 'Not specified' for a field the report doesn't have", () => {
    expect(parsed.field("Signature Block")).toBe(NOT_SPECIFIED);
  });

  it("reads the overall risk level and contract status", () => {
    expect(parsed.riskLevel).toBe("High");
    expect(parsed.status).toBe("Active");
  });

  it("lists every risk, highest severity first", () => {
    expect(parsed.risks.map((r) => [r.title, r.severity])).toEqual([
      ["Automatic renewal", "High"],
      ["Missing limitation of liability", "Medium"],
      ["Short termination window", "Low"],
    ]);
  });

  it("keeps each risk's evidence and explanation", () => {
    const renewal = parsed.risks[0];
    expect(renewal.evidence).toBe("This agreement renews automatically.");
    expect(renewal.explanation).toBe("The contract renews unless notice is given.");
  });

  it("handles a report with no risks section", () => {
    const empty = parseReport("Contract Type:\nNDA\n\nOverall Risk Level:\nLow\n");
    expect(empty.risks).toEqual([]);
    expect(empty.riskLevel).toBe("Low");
  });

  it("copes with Windows line endings", () => {
    const crlf = parseReport("Contract Type:\r\nLease\r\n");
    expect(crlf.field("Contract Type")).toBe("Lease");
  });
});

describe("toSeverity", () => {
  it.each([
    ["High", "High"],
    ["critical", "High"],
    ["MEDIUM", "Medium"],
    ["moderate", "Medium"],
    ["low", "Low"],
    ["", "Unknown"],
    [null, "Unknown"],
    ["whatever", "Unknown"],
  ])("maps %s to %s", (input, expected) => {
    expect(toSeverity(input)).toBe(expected);
  });
});

describe("isMissing", () => {
  it.each(["", "  ", "Not specified", "not assessed", "Unknown", "None", "N/A", null, undefined])(
    "treats %s as missing",
    (value) => {
      expect(isMissing(value)).toBe(true);
    }
  );

  it("keeps real values", () => {
    expect(isMissing("30 days")).toBe(false);
  });
});

describe("fileNameOnly", () => {
  it("strips Windows and Unix folders", () => {
    expect(fileNameOnly("C:\\uploads\\contracts\\nda.pdf")).toBe("nda.pdf");
    expect(fileNameOnly("/srv/contracts/lease.docx")).toBe("lease.docx");
    expect(fileNameOnly("plain.txt")).toBe("plain.txt");
  });
});

describe("formatFileSize", () => {
  it("uses B, KB and MB", () => {
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(2048)).toBe("2 KB");
    expect(formatFileSize(3.5 * 1024 * 1024)).toBe("3.5 MB");
  });
});

describe("formatDate", () => {
  it("returns text that isn't a date unchanged", () => {
    expect(formatDate("soon")).toBe("soon");
  });

  it("formats an ISO date with the year", () => {
    expect(formatDate("2026-03-01T10:00:00Z")).toContain("2026");
  });
});
