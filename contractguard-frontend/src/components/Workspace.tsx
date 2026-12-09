import { useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { UploadCard } from "./UploadCard";
import { AnalyzingPanel, ErrorBanner } from "./StatusPanels";
import { Results } from "./Results";
import { HistoryTable } from "./HistoryTable";
import { HowItWorks } from "./HowItWorks";
import { BrandMark, Button, Highlight } from "../design-system";
import { analyzeFile, fetchContracts, SessionExpired } from "../lib/api";
import { toFriendlyError, validateFile } from "../lib/errors";
import type { Contract, FriendlyError } from "../lib/types";

interface WorkspaceProps {
  session: Session;
  onSignOut: () => void;
  onSessionExpired: () => void;
}

export function Workspace({ session, onSignOut, onSessionExpired }: WorkspaceProps) {
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState("");
  const [reportFileName, setReportFileName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<FriendlyError | null>(null);

  const [contracts, setContracts] = useState<Contract[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState(false);

  const [notSaved, setNotSaved] = useState(false);

  const resultsRef = useRef<HTMLDivElement>(null);

  // Supabase refreshes the token about once an hour and the new session
  // arrives as a prop, so handlers always read the current one.
  const token = session.access_token;

  const email = session.user.email ?? "your account";

  // --------------------------------------------------
  // Contract history
  // --------------------------------------------------

  const showHistory = (request: Promise<Contract[]>) =>
    request
      .then((list) => {
        setContracts(list);
        setHistoryError(false);
      })
      .catch((err) => {
        if (err instanceof SessionExpired) {
          onSessionExpired();
          return;
        }
        console.error("Failed to load contract history:", err);
        setHistoryError(true);
      })
      .finally(() => setHistoryLoading(false));

  const loadContracts = () => showHistory(fetchContracts(token));

  // Load history once when the workspace opens. App remounts the
  // workspace for each signed-in user, so this never shows stale data.
  useEffect(() => {
    showHistory(fetchContracts(token));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const retryHistory = () => {
    setHistoryLoading(true);
    loadContracts();
  };

  // --------------------------------------------------
  // File selection
  // --------------------------------------------------

  const selectFile = (selected: File | null) => {
    setError(null);

    if (!selected) {
      setFile(null);
      return;
    }

    const problem = validateFile(selected);
    if (problem) {
      setFile(null);
      setError(problem);
      return;
    }

    setFile(selected);
  };

  // --------------------------------------------------
  // Analyze contract
  // --------------------------------------------------

  const analyzeContract = async () => {
    if (!file) {
      setError({
        title: "No contract selected",
        detail: "Choose a PDF, DOCX or TXT file first.",
      });
      return;
    }

    setLoading(true);
    setError(null);
    setNotSaved(false);

    try {
      const result = await analyzeFile(file, token);

      setReport(result.report);
      setReportFileName(result.filename);
      if (!result.saved) setNotSaved(true);

      requestAnimationFrame(() => {
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        resultsRef.current?.scrollIntoView({
          behavior: reduceMotion ? "auto" : "smooth",
          block: "start",
        });
      });

      await loadContracts();
    } catch (err) {
      if (err instanceof SessionExpired) {
        onSessionExpired();
        return;
      }
      setError(toFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <div className="app">
      <header className="app-header">
        <div className="container app-header-inner">
          <BrandMark />
          <div className="brand-text">
            <p className="brand-name">ContractGuard AI</p>
            <p className="brand-tagline">Contract intelligence and compliance</p>
          </div>
          <div className="account">
            <span className="account-email" title={email}>
              {email}
            </span>
            <Button size="sm" onClick={onSignOut}>
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="container main">
        <div className="hero">
          <div className="page-intro ds-enter">
            <p className="ds-eyebrow">Contract review</p>
            <h1>
              Know what you're <Highlight sweep>signing</Highlight> before you sign.
            </h1>
            <p>
              Upload a contract and ContractGuard reads it for you. In about a minute you'll see
              who it's between, what it costs, when it ends, the date you must give notice by, and
              the clauses that could cause you trouble.
            </p>
            <ul className="intro-facts">
              <li>PDF, DOCX or TXT</li>
              <li>About a minute per contract</li>
              <li>Private history only you can see</li>
            </ul>
          </div>

          <div className="hero-form">
            <UploadCard
              file={file}
              loading={loading}
              onSelect={selectFile}
              onAnalyze={analyzeContract}
            />

            {error && (
              <ErrorBanner
                error={error}
                onRetry={file && !loading ? analyzeContract : undefined}
                onDismiss={() => setError(null)}
              />
            )}

            {notSaved && (
              <ErrorBanner
                error={{
                  title: "Not saved to your history",
                  detail:
                    "The analysis worked, but it couldn't be saved. Use Download report in the results to keep a copy.",
                }}
                onDismiss={() => setNotSaved(false)}
              />
            )}
          </div>
        </div>

        <div ref={resultsRef} className="results-anchor">
          {loading && file ? (
            <AnalyzingPanel fileName={file.name} />
          ) : report ? (
            <Results report={report} fileName={reportFileName} />
          ) : null}
        </div>

        {!report && !loading && <HowItWorks />}

        <HistoryTable
          contracts={contracts}
          loading={historyLoading}
          error={historyError}
          onRetry={retryHistory}
        />
      </main>

      <footer className="app-footer">
        <div className="container app-footer-inner">
          <p>
            <strong>ContractGuard AI</strong> · Contract intelligence and compliance
          </p>
          <p>
            ContractGuard is an automated review tool and doesn't give legal advice. For contracts
            with high risk or high value, have a qualified lawyer check the findings.
          </p>
        </div>
      </footer>
    </div>
  );
}
