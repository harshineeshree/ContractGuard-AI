// Shown before the first analysis, so new users know what to expect.
import { SectionHeader, Sheet } from "../design-system";

const STEPS = [
  {
    title: "Upload your contract",
    text: "Drop in a PDF, Word (DOCX) or plain-text file. Scanned images without selectable text may not read well.",
  },
  {
    title: "We read every clause",
    text: "ContractGuard pulls out the parties, dates, payment terms and notice periods, then checks for missing clauses and renewal traps.",
  },
  {
    title: "Review and act",
    text: "See a plain-language summary, your renewal notice deadline and each risk with the exact wording it came from.",
  },
];

const CHECKS = [
  "Automatic renewal and notice deadlines",
  "Payment terms",
  "Termination clause",
  "Governing law and dispute resolution",
  "Confidentiality and scope of work",
  "Service level commitments",
];

export function HowItWorks() {
  return (
    <section className="how" aria-labelledby="how-title">
      <SectionHeader
        id="how-title"
        title="How it works"
        subtitle="Three steps, about a minute per contract."
      />

      <div className="how-grid">
        <ol className="how-steps">
          {STEPS.map((step, index) => (
            <Sheet as="li" key={step.title} className="how-step" enter stagger={index + 1}>
              <span className="how-number" aria-hidden="true">
                {index + 1}
              </span>
              <div>
                <h3 className="how-step-title">{step.title}</h3>
                <p className="how-step-text">{step.text}</p>
              </div>
            </Sheet>
          ))}
        </ol>

        <Sheet className="how-checks" enter stagger={4}>
          <h3 className="how-step-title">What ContractGuard checks</h3>
          <ul>
            {CHECKS.map((check) => (
              <li key={check}>{check}</li>
            ))}
          </ul>
        </Sheet>
      </div>
    </section>
  );
}
