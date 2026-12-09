import { useMemo } from "react";
import { isMissing, parseReport } from "../lib/report";
import type { ParsedReport, Risk, Severity } from "../lib/report";
import { RiskBadge } from "./RiskBadge";
import { AlertIcon, CalendarIcon, CheckIcon } from "./Icons";

interface ResultsProps {
  report: string;
  fileName: string;
}

function downloadReport(report: string, fileName: string) {
  const base = fileName.replace(/\.[^.]+$/, "") || "contract";
  const url = URL.createObjectURL(new Blob([report], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${base}-contractguard-report.txt`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Results({ report, fileName }: ResultsProps) {
  const parsed = useMemo(() => parseReport(report), [report]);

  return (
    <section className="results" aria-labelledby="results-title">
      <div className="section-head section-head--row">
        <div className="section-head-text">
          <h2 id="results-title" className="section-title">
            Analysis results
          </h2>
          <p className="section-subtitle" title={fileName}>
            {fileName}
          </p>
        </div>
        <button
          type="button"
          className="button button--secondary button--sm"
          onClick={() => downloadReport(report, fileName)}
        >
          Download report
        </button>
      </div>

      <div className="results-top">
        <SummaryCard parsed={parsed} />
        <RenewalCard parsed={parsed} />
      </div>

      <NextSteps parsed={parsed} />

      <RisksCard risks={parsed.risks} />

      <details className="card full-report">
        <summary>View the full text report, exactly as the analysis produced it</summary>
        <pre>{report}</pre>
      </details>
    </section>
  );
}

// ---------------------------------------------------------------------------

function Value({ value }: { value: string }) {
  return isMissing(value) ? (
    <dd className="value value--missing">Not specified</dd>
  ) : (
    <dd className="value">{value}</dd>
  );
}

function SummaryCard({ parsed }: { parsed: ParsedReport }) {
  const { field } = parsed;
  const payment = isMissing(field("Payment Frequency"))
    ? field("Payment")
    : `${field("Payment")} · ${field("Payment Frequency")}`;

  const rows: [string, string][] = [
    ["Parties", field("Parties")],
    ["Effective date", field("Effective Date")],
    ["Expiration date", field("Expiration Date")],
    ["Duration", field("Contract Duration")],
    ["Payment", isMissing(field("Payment")) ? field("Payment") : payment],
    ["Termination notice", field("Termination Notice Period")],
  ];

  return (
    <article className="card summary-card" aria-labelledby="summary-title">
      <div className="summary-head">
        <div>
          <p className="eyebrow">Contract summary</p>
          <h3 id="summary-title" className="summary-type">
            {isMissing(field("Contract Type")) ? "Contract type not identified" : field("Contract Type")}
          </h3>
        </div>
        <div className="summary-meta">
          <RiskBadge level={parsed.riskLevel} size="lg" suffix=" risk" />
          {!isMissing(parsed.status) && <span className="status-pill">{parsed.status}</span>}
        </div>
      </div>

      <p className="verdict">{buildVerdict(parsed)}</p>

      <dl className="field-grid">
        {rows.map(([label, value]) => (
          <div key={label} className={`field ${label === "Parties" ? "field--wide" : ""}`}>
            <dt className="label">{label}</dt>
            <Value value={value} />
          </div>
        ))}
      </dl>
    </article>
  );
}

// ---------------------------------------------------------------------------

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function countBySeverity(risks: Risk[], level: Severity) {
  return risks.filter((r) => r.severity === level).length;
}

function buildVerdict({ field, riskLevel, risks }: ParsedReport): string {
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

// ---------------------------------------------------------------------------

const KEY_TERMS: [string, string][] = [
  ["Payment", "payment terms"],
  ["Termination Notice Period", "termination notice"],
  ["Governing Law", "governing law"],
  ["Dispute Resolution", "dispute resolution"],
];

function NextSteps({ parsed }: { parsed: ParsedReport }) {
  const { field, risks } = parsed;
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
    steps.push(
      `Have a lawyer review the ${plural(high, "high-severity issue")} before you sign or renew.`
    );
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

  return (
    <article className="card next-steps" aria-labelledby="next-steps-title">
      <div className="card-head">
        <h3 id="next-steps-title" className="card-title">
          Suggested next steps
        </h3>
        <p className="card-subtitle">Based on the renewal date and the risks found in this contract.</p>
      </div>
      <ol className="next-steps-list">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </article>
  );
}

// ---------------------------------------------------------------------------

type Tone = "danger" | "warning" | "ok" | "neutral";

const DEADLINE_STATUS: Record<string, { tone: Tone; text: string }> = {
  PASSED: { tone: "danger", text: "Notice deadline has passed" },
  URGENT: { tone: "danger", text: "Deadline is within 7 days" },
  UPCOMING: { tone: "warning", text: "Deadline is within 30 days" },
  SAFE: { tone: "ok", text: "No action needed yet" },
};

function RenewalCard({ parsed }: { parsed: ParsedReport }) {
  const { field } = parsed;
  const terms = field("Renewal Terms");
  const deadline = field("Renewal Deadline");
  const notice = field("Renewal Notice Period");
  const statusKey = field("Renewal Deadline Status").toUpperCase().trim();
  const hasRenewal = !isMissing(terms) || !isMissing(deadline);

  const status = DEADLINE_STATUS[statusKey] ?? {
    tone: "neutral" as Tone,
    text: hasRenewal ? "Deadline not assessed" : "No renewal terms found",
  };

  return (
    <article className={`card renewal-card renewal-card--${status.tone}`} aria-labelledby="renewal-title">
      <div className="renewal-head">
        <span className="renewal-icon">
          <CalendarIcon />
        </span>
        <div>
          <p className="eyebrow">Renewal alert</p>
          <h3 id="renewal-title" className="renewal-status">
            {status.text}
          </h3>
        </div>
      </div>

      {hasRenewal ? (
        <>
          <dl className="renewal-facts">
            <div>
              <dt className="label">Notice deadline</dt>
              <Value value={deadline} />
            </div>
            <div>
              <dt className="label">Notice period</dt>
              <Value value={notice} />
            </div>
          </dl>
          {!isMissing(terms) && <p className="renewal-terms">{terms}</p>}
        </>
      ) : (
        <p className="renewal-terms">
          The contract doesn't mention automatic renewal, so there's no notice deadline to track.
        </p>
      )}
    </article>
  );
}

// ---------------------------------------------------------------------------

function RisksCard({ risks }: { risks: Risk[] }) {
  const counts = risks.reduce<Record<Severity, number>>(
    (acc, r) => ({ ...acc, [r.severity]: acc[r.severity] + 1 }),
    { High: 0, Medium: 0, Low: 0, Unknown: 0 }
  );

  const countText = (["High", "Medium", "Low"] as const)
    .filter((level) => counts[level] > 0)
    .map((level) => `${counts[level]} ${level.toLowerCase()}`)
    .join(" · ");

  return (
    <article className="card risks-card" aria-labelledby="risks-title">
      <div className="card-head card-head--row">
        <div>
          <h3 id="risks-title" className="card-title">
            Risks found
            <span className="count">{risks.length}</span>
          </h3>
          <p className="card-subtitle">
            {risks.length > 0
              ? `${countText}. Highest severity first.`
              : "Issues the analysis flagged in this contract."}
          </p>
        </div>
      </div>

      {risks.length > 0 && (
        <dl className="severity-guide" aria-label="What the severity levels mean">
          <div>
            <dt><RiskBadge level="High" /></dt>
            <dd>Could cost you money or leave you unprotected. Fix before signing.</dd>
          </div>
          <div>
            <dt><RiskBadge level="Medium" /></dt>
            <dd>Worth negotiating or clarifying with the other party.</dd>
          </div>
          <div>
            <dt><RiskBadge level="Low" /></dt>
            <dd>Minor. Good to know, rarely a problem.</dd>
          </div>
        </dl>
      )}

      {risks.length === 0 ? (
        <div className="risks-empty">
          <CheckIcon size={22} />
          <p>No contractual risks were detected in this document.</p>
        </div>
      ) : (
        <ol className="risk-list">
          {risks.map((risk, index) => (
            <li key={`${risk.title}-${index}`} className={`risk risk--${risk.severity.toLowerCase()}`}>
              <div className="risk-head">
                <h4 className="risk-title">{risk.title}</h4>
                <RiskBadge level={risk.severity} />
              </div>
              {risk.explanation && <p className="risk-explanation">{risk.explanation}</p>}
              {risk.evidence && !isMissing(risk.evidence) && (
                <figure className="risk-evidence">
                  <figcaption className="label">
                    <AlertIcon size={14} /> Evidence from the contract
                  </figcaption>
                  <blockquote>
                    <span className="hl">{risk.evidence}</span>
                  </blockquote>
                </figure>
              )}
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}
