import { useId, useState } from "react";
import { fileNameOnly, formatDate, isMissing, toSeverity } from "../lib/report";
import type { Severity } from "../lib/report";
import type { Contract } from "../lib/types";
import { RiskBadge } from "./RiskBadge";
import { FileIcon } from "./Icons";

// True on the hosted demo (VITE_API_URL set at build time), where nothing is saved.
const HOSTED_DEMO = Boolean(import.meta.env.VITE_API_URL);

interface HistoryTableProps {
  contracts: Contract[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}

type RiskFilter = "All" | Severity;

const PAGE_SIZE = 10;

function show(value: string | null) {
  return value && !isMissing(value) ? value : <span className="muted">—</span>;
}

export function HistoryTable({ contracts, loading, error, onRetry }: HistoryTableProps) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState<RiskFilter>("All");
  const [limit, setLimit] = useState(PAGE_SIZE);

  const sorted = [...contracts].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  const needle = query.trim().toLowerCase();
  const visible = sorted.filter((contract) => {
    const matchesText =
      needle === "" ||
      fileNameOnly(contract.filename).toLowerCase().includes(needle) ||
      (contract.contract_type ?? "").toLowerCase().includes(needle) ||
      (contract.parties ?? "").toLowerCase().includes(needle);
    const matchesRisk = riskFilter === "All" || toSeverity(contract.risk_level) === riskFilter;
    return matchesText && matchesRisk;
  });

  const countFor = (level: Severity) =>
    contracts.filter((c) => toSeverity(c.risk_level) === level).length;
  const highCount = countFor("High");

  const allTabs: { value: RiskFilter; label: string; count: number }[] = [
    { value: "All", label: "All", count: contracts.length },
    { value: "High", label: "High", count: highCount },
    { value: "Medium", label: "Medium", count: countFor("Medium") },
    { value: "Low", label: "Low", count: countFor("Low") },
    { value: "Unknown", label: "Not assessed", count: countFor("Unknown") },
  ];
  // Hide empty levels, but keep "All" and the one currently selected.
  const riskTabs = allTabs.filter(
    (tab) => tab.value === "All" || tab.value === riskFilter || tab.count > 0
  );
  const filtered = needle !== "" || riskFilter !== "All";

  const clearFilters = () => {
    setQuery("");
    setRiskFilter("All");
  };

  let subtitle = HOSTED_DEMO
    ? "This demo does not save anything, so nothing is listed here."
    : "Every contract you analyze is saved here so you can come back to it.";
  if (contracts.length > 0) {
    subtitle = `${contracts.length} contract${contracts.length === 1 ? "" : "s"} analyzed`;
    if (highCount > 0) subtitle += `, ${highCount} rated high risk`;
    subtitle += ".";
  }

  return (
    <section className="history" aria-labelledby="history-title">
      <div className="section-head section-head--row">
        <div className="section-head-text">
          <h2 id="history-title" className="section-title">
            Past analyses
          </h2>
          <p className="section-subtitle" style={{ whiteSpace: "normal" }}>
            {subtitle}
          </p>
        </div>
        {!loading && (
          <button type="button" className="button button--secondary button--sm" onClick={onRetry}>
            Refresh
          </button>
        )}
      </div>

      {!loading && !error && contracts.length > 0 && (
        <div className="history-filters">
          <div className="filter-field filter-field--grow">
            <label htmlFor={searchId} className="label">
              Search
            </label>
            <input
              id={searchId}
              type="search"
              className="input"
              placeholder="File name, contract type or party"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="filter-field">
            <span className="label" id="risk-filter-label">
              Risk level
            </span>
            <div className="tabs" role="group" aria-labelledby="risk-filter-label">
              {riskTabs.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  className="tab"
                  aria-pressed={riskFilter === tab.value}
                  onClick={() => {
                    setRiskFilter(tab.value);
                    setLimit(PAGE_SIZE);
                  }}
                >
                  {tab.label}
                  <span className="tab-count">{tab.count}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="card history-state">
          <span className="spinner spinner--accent" aria-hidden="true" />
          Loading past analyses…
        </div>
      ) : error ? (
        <div className="card history-state">
          <p>Past analyses couldn't be loaded. The server may not be running.</p>
          <button type="button" className="button button--secondary button--sm" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : sorted.length === 0 ? (
        <div className="card history-state">
          <p>
            {HOSTED_DEMO
              ? "History is turned off on this demo, so analyses are not saved."
              : "No contracts analyzed yet. Upload one above and it will appear here."}
          </p>
        </div>
      ) : visible.length === 0 ? (
        <div className="card history-state">
          <p>No past analyses match these filters.</p>
          <button type="button" className="button button--secondary button--sm" onClick={clearFilters}>
            Clear filters
          </button>
        </div>
      ) : (
        <>
          {filtered && (
            <p className="history-count" aria-live="polite">
              {visible.length} of {contracts.length} match
            </p>
          )}
          <div className="card table-card">
            <table className="history-table">
              <thead>
                <tr>
                  <th scope="col">Contract</th>
                  <th scope="col">Type</th>
                  <th scope="col">Risk</th>
                  <th scope="col">Status</th>
                  <th scope="col">Expires</th>
                  <th scope="col">Analyzed</th>
                </tr>
              </thead>
              <tbody>
                {visible.slice(0, limit).map((contract) => (
                  <tr key={contract.id}>
                    <td data-label="Contract" className="cell-file">
                      <FileIcon size={16} />
                      <span className="file-name" title={contract.filename}>
                        {fileNameOnly(contract.filename)}
                      </span>
                    </td>
                    <td data-label="Type">{show(contract.contract_type)}</td>
                    <td data-label="Risk">
                      <RiskBadge level={toSeverity(contract.risk_level)} />
                    </td>
                    <td data-label="Status">{show(contract.status)}</td>
                    <td data-label="Expires">{show(contract.expiration_date)}</td>
                    <td data-label="Analyzed" className="cell-date">
                      <time
                        dateTime={contract.created_at}
                        title={new Date(contract.created_at).toLocaleString()}
                      >
                        {formatDate(contract.created_at)}
                      </time>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {visible.length > limit && (
            <div className="history-more">
              <span className="history-count">
                Showing {limit} of {visible.length}
              </span>
              <button
                type="button"
                className="button button--secondary button--sm"
                onClick={() => setLimit((n) => n + PAGE_SIZE)}
              >
                Show {Math.min(PAGE_SIZE, visible.length - limit)} more
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
