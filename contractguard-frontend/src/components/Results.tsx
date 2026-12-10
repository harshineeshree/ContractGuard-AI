import { useMemo } from "react";
import { isMissing, parseReport } from "../lib/report";
import type { ParsedReport, Risk } from "../lib/report";
import { buildNextSteps, buildVerdict, renewalSummary, severityCountText } from "../lib/insights";
import {
  AlertIcon,
  Button,
  CalendarIcon,
  CheckIcon,
  Count,
  cx,
  SectionHeader,
  Sheet,
  stagger,
} from "../design-system";
import { RiskBadge } from "./RiskBadge";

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
      <div className="results-header ds-enter">
        <SectionHeader
          id="results-title"
          title="Analysis results"
          subtitle={fileName}
          truncateSubtitle
          action={
            <Button size="sm" onClick={() => downloadReport(report, fileName)}>
              Download report
            </Button>
          }
        />
      </div>

      <div className="results-top">
        <SummaryCard parsed={parsed} />
        <RenewalCard parsed={parsed} />
      </div>

      <NextSteps parsed={parsed} />

      <RisksCard risks={parsed.risks} />

      <Sheet as="div" padding="none" enter stagger={5}>
        <details className="full-report">
          <summary>View the full text report, exactly as the analysis produced it</summary>
          <pre>{report}</pre>
        </details>
      </Sheet>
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
    <Sheet as="article" className="summary-card" aria-labelledby="summary-title" enter stagger={1}>
      <div className="summary-head">
        <div>
          <p className="ds-eyebrow">Contract summary</p>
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
          <div key={label} className={cx("field", label === "Parties" && "field--wide")}>
            <dt className="ds-label">{label}</dt>
            <Value value={value} />
          </div>
        ))}
      </dl>
    </Sheet>
  );
}

function NextSteps({ parsed }: { parsed: ParsedReport }) {
  const steps = buildNextSteps(parsed);

  return (
    <Sheet as="article" className="next-steps" aria-labelledby="next-steps-title" enter stagger={3}>
      <SectionHeader
        id="next-steps-title"
        size="card"
        level={3}
        title="Suggested next steps"
        subtitle="Based on the renewal date and the risks found in this contract."
      />
      <ol className="next-steps-list">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </Sheet>
  );
}

function RenewalCard({ parsed }: { parsed: ParsedReport }) {
  const renewal = renewalSummary(parsed);

  return (
    <Sheet
      as="article"
      className={cx("renewal-card", `renewal-card--${renewal.tone}`)}
      aria-labelledby="renewal-title"
      enter
      stagger={2}
    >
      <div className="renewal-head">
        <span className="renewal-icon">
          <CalendarIcon />
        </span>
        <div>
          <p className="ds-eyebrow">Renewal alert</p>
          <h3 id="renewal-title" className="renewal-status">
            {renewal.text}
          </h3>
        </div>
      </div>

      {renewal.hasRenewal ? (
        <>
          <dl className="renewal-facts">
            <div>
              <dt className="ds-label">Notice deadline</dt>
              <Value value={renewal.deadline} />
            </div>
            <div>
              <dt className="ds-label">Notice period</dt>
              <Value value={renewal.notice} />
            </div>
          </dl>
          {!isMissing(renewal.terms) && <p className="renewal-terms">{renewal.terms}</p>}
        </>
      ) : (
        <p className="renewal-terms">
          The contract doesn't mention automatic renewal, so there's no notice deadline to track.
        </p>
      )}
    </Sheet>
  );
}

function RisksCard({ risks }: { risks: Risk[] }) {
  return (
    <Sheet as="article" className="risks-card" aria-labelledby="risks-title" enter stagger={4}>
      <SectionHeader
        id="risks-title"
        size="card"
        level={3}
        title={
          <>
            Risks found <Count>{risks.length}</Count>
          </>
        }
        subtitle={
          risks.length > 0
            ? `${severityCountText(risks)}. Highest severity first.`
            : "Issues the analysis flagged in this contract."
        }
      />

      {risks.length > 0 && (
        <dl className="severity-guide" aria-label="What the severity levels mean">
          <div>
            <dt>
              <RiskBadge level="High" />
            </dt>
            <dd>Could cost you money or leave you unprotected. Fix before signing.</dd>
          </div>
          <div>
            <dt>
              <RiskBadge level="Medium" />
            </dt>
            <dd>Worth negotiating or clarifying with the other party.</dd>
          </div>
          <div>
            <dt>
              <RiskBadge level="Low" />
            </dt>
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
            <li
              key={`${risk.title}-${index}`}
              className={cx("risk", `risk--${risk.severity.toLowerCase()}`, "ds-enter-fast")}
              style={stagger(index + 5)}
            >
              <div className="risk-head">
                <h4 className="risk-title">{risk.title}</h4>
                <RiskBadge level={risk.severity} />
              </div>
              {risk.explanation && <p className="risk-explanation">{risk.explanation}</p>}
              {risk.evidence && !isMissing(risk.evidence) && (
                <figure className="risk-evidence">
                  <figcaption className="ds-label">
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
    </Sheet>
  );
}
