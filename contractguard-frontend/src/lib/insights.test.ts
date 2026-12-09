import { describe, expect, it } from "vitest";
import { SAMPLE_REPORT } from "../test/fixtures";
import {
  buildNextSteps,
  buildVerdict,
  plural,
  renewalSummary,
  severityCountText,
} from "./insights";
import { parseReport } from "./report";

const report = (extra: string) => parseReport(extra);

describe("plural", () => {
  it("adds an s except for one", () => {
    expect(plural(1, "issue")).toBe("1 issue");
    expect(plural(3, "issue")).toBe("3 issues");
    expect(plural(0, "issue")).toBe("0 issues");
  });
});

describe("buildVerdict", () => {
  it("names the contract type, rating and high-severity count", () => {
    expect(buildVerdict(parseReport(SAMPLE_REPORT))).toBe(
      "This master services agreement is rated high risk, with 3 issues flagged, 1 of them high severity."
    );
  });

  it("says so when nothing was flagged", () => {
    expect(buildVerdict(report("Overall Risk Level:\nLow\n"))).toBe(
      "This contract is rated low risk, and no issues were flagged."
    );
  });

  it("explains a missing rating", () => {
    expect(buildVerdict(report("Contract Type:\nLease\n"))).toBe(
      "This lease hasn't been given an overall risk rating, and no issues were flagged."
    );
  });
});

describe("buildNextSteps", () => {
  it("puts the renewal deadline first, then lawyer review, then missing terms", () => {
    const steps = buildNextSteps(parseReport(SAMPLE_REPORT));
    expect(steps[0]).toContain("Add November 1, 2026 to your calendar");
    expect(steps).toContain(
      "Have a lawyer review the 1 high-severity issue before you sign or renew."
    );
    expect(steps).toContain(
      "Go through the 1 medium-severity issue and decide which to raise with the other party."
    );
    expect(steps.at(-1)).toBe("Ask the other party to add the missing term: governing law.");
  });

  it.each([
    ["PASSED", "has passed"],
    ["URGENT", "Act this week"],
    ["SAFE", "set a reminder a month before"],
  ])("words a %s deadline", (status, phrase) => {
    const steps = buildNextSteps(report(`Renewal Deadline Status:\n${status}\n`));
    expect(steps[0]).toContain(phrase);
  });

  it("has a calm default when nothing needs doing", () => {
    const allTerms =
      "Payment:\n$1\n\nTermination Notice Period:\n30 days\n\nGoverning Law:\nIndia\n\nDispute Resolution:\nCourts\n";
    expect(buildNextSteps(report(allTerms))).toEqual([
      "Nothing needs action right now. Keep this analysis for your records.",
    ]);
  });
});

describe("renewalSummary", () => {
  it("maps the deadline status to a tone and message", () => {
    const summary = renewalSummary(parseReport(SAMPLE_REPORT));
    expect(summary).toMatchObject({
      tone: "warning",
      text: "Deadline is within 30 days",
      hasRenewal: true,
      deadline: "November 1, 2026",
      notice: "60 days",
    });
  });

  it("is neutral when the contract doesn't renew", () => {
    expect(renewalSummary(report("Contract Type:\nNDA\n"))).toMatchObject({
      tone: "neutral",
      text: "No renewal terms found",
      hasRenewal: false,
    });
  });

  it("is neutral but honest when renewal exists without a status", () => {
    expect(renewalSummary(report("Renewal Terms:\nRenews yearly\n")).text).toBe(
      "Deadline not assessed"
    );
  });
});

describe("severityCountText", () => {
  it("lists non-zero levels from high to low", () => {
    expect(severityCountText(parseReport(SAMPLE_REPORT).risks)).toBe("1 high · 1 medium · 1 low");
    expect(severityCountText([])).toBe("");
  });
});
