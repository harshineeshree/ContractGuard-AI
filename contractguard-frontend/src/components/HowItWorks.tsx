// Shown before the first analysis, so new users know what to expect.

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
      <div className="section-head">
        <h2 id="how-title" className="section-title">
          How it works
        </h2>
        <p className="section-subtitle">Three steps, about a minute per contract.</p>
      </div>

      <div className="how-grid">
        <ol className="how-steps">
          {STEPS.map((step, index) => (
            <li key={step.title} className="card how-step">
              <span className="how-number" aria-hidden="true">
                {index + 1}
              </span>
              <div>
                <h3 className="how-step-title">{step.title}</h3>
                <p className="how-step-text">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="card how-checks">
          <h3 className="how-step-title">What ContractGuard checks</h3>
          <ul>
            {CHECKS.map((check) => (
              <li key={check}>{check}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
