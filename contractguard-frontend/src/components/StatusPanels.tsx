import type { FriendlyError } from "../lib/types";
import { Alert, Button, ProgressBar, Sheet, Spinner, stagger } from "../design-system";

interface ErrorBannerProps {
  error: FriendlyError;
  onRetry?: () => void;
  onDismiss: () => void;
}

export function ErrorBanner({ error, onRetry, onDismiss }: ErrorBannerProps) {
  return (
    <Alert
      tone="danger"
      title={error.title}
      onDismiss={onDismiss}
      dismissLabel="Dismiss error"
      action={
        onRetry && (
          <Button size="sm" onClick={onRetry}>
            Try again
          </Button>
        )
      }
    >
      {error.detail}
    </Alert>
  );
}

const CHECKS = [
  "Reading the document text",
  "Finding parties, dates and payment terms",
  "Working out the renewal notice deadline",
  "Checking for missing or risky clauses",
];

export function AnalyzingPanel({ fileName }: { fileName: string }) {
  return (
    <Sheet as="section" className="analyzing" aria-live="polite" aria-busy="true" enter>
      <div className="analyzing-head">
        <Spinner tone="accent" />
        <div>
          <p className="analyzing-title">Analyzing {fileName}</p>
          <p className="analyzing-sub">
            Reading the contract, extracting key terms and checking for risks. This can take up to a
            minute.
          </p>
        </div>
      </div>
      <ProgressBar label={`Analyzing ${fileName}`} />
      <ul className="analyzing-checks">
        {CHECKS.map((check, index) => (
          <li key={check} className="ds-enter-fast" style={stagger(index + 1)}>
            {check}
          </li>
        ))}
      </ul>
      <p className="analyzing-note">
        Keep this tab open. Your results will appear here, and the analysis is saved to your
        private history.
      </p>
    </Sheet>
  );
}
