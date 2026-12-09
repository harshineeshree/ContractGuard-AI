import { useEffect, useRef, useState } from "react";
import "./App.css";
import { UploadCard } from "./components/UploadCard";
import { AnalyzingPanel, ErrorBanner } from "./components/StatusPanels";
import { Results } from "./components/Results";
import { HistoryTable } from "./components/HistoryTable";
import { HowItWorks } from "./components/HowItWorks";
import { BrandMark } from "./components/Icons";
import { AnalysisError, httpError, toFriendlyError, validateFile } from "./lib/errors";
import type { Contract, FriendlyError } from "./lib/types";

// Local: "/api" (the Vite dev server forwards it to the backend).
// Online: set VITE_API_URL to the backend address, for example
// https://my-backend.onrender.com/api
const API_URL = (
  (import.meta.env.VITE_API_URL as string | undefined) ?? "/api"
).replace(/\/+$/, "");

// Same API call as before: GET /api/contracts
async function fetchContracts(): Promise<Contract[]> {
  const response = await fetch(`${API_URL}/contracts`);

  if (!response.ok) {
    throw new Error("Failed to load contracts");
  }

  const data = await response.json();
  return data.contracts || [];
}

function App() {
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState("");
  const [reportFileName, setReportFileName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<FriendlyError | null>(null);

  const [contracts, setContracts] = useState<Contract[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState(false);

  const resultsRef = useRef<HTMLDivElement>(null);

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
        console.error("Failed to load contract history:", err);
        setHistoryError(true);
      })
      .finally(() => setHistoryLoading(false));

  const loadContracts = () => showHistory(fetchContracts());

  // Load history when the page opens
  useEffect(() => {
    showHistory(fetchContracts());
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
  // Analyze contract (same API call as before)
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

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch(`${API_URL}/contracts/analyze`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new AnalysisError(httpError(response.status, errorText));
      }

      const data = await response.json();

      // The backend reports some problems as { error: "..." } with status 200.
      if (data.error) {
        throw new AnalysisError({
          title: "This file couldn't be analyzed",
          detail: String(data.error),
        });
      }

      if (!data.report) {
        throw new AnalysisError({
          title: "The analysis came back empty",
          detail: "The server didn't return a report for this file. Try again, or choose a different file.",
        });
      }

      setReport(data.report);
      setReportFileName(data.filename || file.name);

      requestAnimationFrame(() => {
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        resultsRef.current?.scrollIntoView({
          behavior: reduceMotion ? "auto" : "smooth",
          block: "start",
        });
      });

      await loadContracts();
    } catch (err) {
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
          <div>
            <p className="brand-name">ContractGuard AI</p>
            <p className="brand-tagline">Contract intelligence and compliance</p>
          </div>
        </div>
      </header>

      <main className="container main">
        <div className="hero">
          <div className="page-intro">
            <p className="eyebrow">Contract review</p>
            <h1>
              Know what you're <mark>signing</mark> before you sign.
            </h1>
            <p>
              Upload a contract and ContractGuard reads it for you. In about a minute you'll see
              who it's between, what it costs, when it ends, the date you must give notice by, and
              the clauses that could cause you trouble.
            </p>
            <ul className="intro-facts">
              <li>PDF, DOCX or TXT</li>
              <li>About a minute per contract</li>
              <li>Results in plain language</li>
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
          </div>
        </div>

        <div ref={resultsRef} className="results-anchor">
          {loading && file ? (
            <AnalyzingPanel fileName={file.name} />
          ) : (
            report ? <Results report={report} fileName={reportFileName} /> : null
          )}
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

export default App;

