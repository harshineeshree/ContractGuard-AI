import type { FriendlyError } from "../lib/types";
import { AlertIcon, CloseIcon } from "./Icons";

// True on the hosted demo (VITE_API_URL set at build time), where nothing is saved.
const HOSTED_DEMO = Boolean(import.meta.env.VITE_API_URL);

interface ErrorBannerProps {
  error: FriendlyError;
  onRetry?: () => void;
  onDismiss: () => void;
}

export function ErrorBanner({ error, onRetry, onDismiss }: ErrorBannerProps) {
  return (
    <div className="error-banner" role="alert">
      <span className="error-banner-icon">
        <AlertIcon />
      </span>
      <div className="error-banner-body">
        <p className="error-banner-title">{error.title}</p>
        <p className="error-banner-detail">{error.detail}</p>
        {onRetry && (
          <button type="button" className="button button--secondary button--sm" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
      <button
        type="button"
        className="icon-button"
        onClick={onDismiss}
        aria-label="Dismiss error"
        title="Dismiss"
      >
        <CloseIcon size={16} />
      </button>
    </div>
  );
}

export function AnalyzingPanel({ fileName }: { fileName: string }) {
  return (
    <section className="card analyzing" aria-live="polite" aria-busy="true">
      <div className="analyzing-head">
        <span className="spinner spinner--accent" aria-hidden="true" />
        <div>
          <p className="analyzing-title">Analyzing {fileName}</p>
          <p className="card-subtitle">
            Reading the contract, extracting key terms and checking for risks. This can take up to a minute.
          </p>
        </div>
      </div>
      <div className="progress" aria-hidden="true">
        <span className="progress-bar" />
      </div>
      <ul className="analyzing-checks">
        <li>Reading the document text</li>
        <li>Finding parties, dates and payment terms</li>
        <li>Working out the renewal notice deadline</li>
        <li>Checking for missing or risky clauses</li>
      </ul>
      <p className="analyzing-note">
        Keep this tab open. Your results will appear here
        {HOSTED_DEMO ? "." : ", and the analysis is saved to Past analyses."}
      </p>
    </section>
  );
}
