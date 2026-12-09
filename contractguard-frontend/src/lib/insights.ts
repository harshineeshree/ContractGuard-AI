// Plain-language conclusions drawn from a parsed report. Pure functions,
// so the wording rules are easy to test.
import { isMissing } from "./report";
import type { ParsedReport, Risk, Severity } from "./report";

export function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export function countBySeverity(risks: Risk[], level: Severity) {
  return risks.filter((r) => r.severity === level).length;
}

// "This service agreement is rated medium risk, with 5 issues flagged."
export function buildVerdict({ field, riskLevel, risks }: ParsedReport): string {
  const type = field("Contract Type");
  const subject = isMissing(type) ? "This contract" : `This ${type.toLowerCase()}`;
  const rating =
    riskLevel === "Unknown"
      ? "hasn't been given an overall risk rating"
      : `is rated ${riskLevel.toLowerCase()} risk`;

  if (risks.length === 0) {
    return `${subject} ${rating}, and no issues were flagged.`;
  }

  const high = countBySeverity(risks, "High");
  const highText = high > 0 ? `, ${high} of them high severity` : "";
  return `${subject} ${rating}, with ${plural(risks.length, "issue")} flagged${highText}.`;
}

const KEY_TERMS: [string, string][] = [
  ["Payment", "payment terms"],
  ["Termination Notice Period", "termination notice"],
  ["Governing Law", "governing law"],
  ["Dispute Resolution", "dispute resolution"],
];

export function buildNextSteps({ field, risks }: ParsedReport): string[] {
  const steps: string[] = [];
  const high = countBySeverity(risks, "High");
  const medium = countBySeverity(risks, "Medium");
  const deadline = field("Renewal Deadline");
  const deadlineText = isMissing(deadline) ? "the notice deadline" : deadline;

  switch (field("Renewal Deadline Status").toUpperCase().trim()) {
    case "PASSED":
      steps.push(
        `The renewal notice deadline (${deadlineText}) has passed. Check whether the contract has already renewed before you rely on ending it.`
      );
      break;
    case "URGENT":
      steps.push(
        `Act this week: send written notice before ${deadlineText} if you don't want the contract to renew.`
      );
      break;
    case "UPCOMING":
      steps.push(
        `Add ${deadlineText} to your calendar. It's the last day to give notice if you don't want the contract to renew.`
      );
      break;
    case "SAFE":
      steps.push(`Note the renewal notice deadline, ${deadlineText}, and set a reminder a month before.`);
      break;
  }

  if (high > 0) {
    steps.push(`Have a lawyer review the ${plural(high, "high-severity issue")} before you sign or renew.`);
  }

  if (medium > 0) {
    steps.push(
      `Go through the ${plural(medium, "medium-severity issue")} and decide which to raise with the other party.`
    );
  }

  const missing = KEY_TERMS.filter(([label]) => isMissing(field(label))).map(([, name]) => name);
  if (missing.length > 0) {
    steps.push(
      `Ask the other party to add the missing ${missing.length === 1 ? "term" : "terms"}: ${missing.join(", ")}.`
    );
  }

  if (steps.length === 0) {
    steps.push("Nothing needs action right now. Keep this analysis for your records.");
  }

  return steps;
}

export type RenewalTone = "danger" | "warning" | "ok" | "neutral";

const DEADLINE_STATUS: Record<string, { tone: RenewalTone; text: string }> = {
  PASSED: { tone: "danger", text: "Notice deadline has passed" },
  URGENT: { tone: "danger", text: "Deadline is within 7 days" },
  UPCOMING: { tone: "warning", text: "Deadline is within 30 days" },
  SAFE: { tone: "ok", text: "No action needed yet" },
};

export function renewalSummary({ field }: ParsedReport) {
  const terms = field("Renewal Terms");
  const deadline = field("Renewal Deadline");
  const notice = field("Renewal Notice Period");
  const hasRenewal = !isMissing(terms) || !isMissing(deadline);
  const status = DEADLINE_STATUS[field("Renewal Deadline Status").toUpperCase().trim()] ?? {
    tone: "neutral" as RenewalTone,
    text: hasRenewal ? "Deadline not assessed" : "No renewal terms found",
  };

  return { ...status, hasRenewal, terms, deadline, notice };
}

// "2 high · 3 medium"
export function severityCountText(risks: Risk[]): string {
  return (["High", "Medium", "Low"] as const)
    .map((level) => [level, countBySeverity(risks, level)] as const)
    .filter(([, count]) => count > 0)
    .map(([level, count]) => `${count} ${level.toLowerCase()}`)
    .join(" · ");
}
