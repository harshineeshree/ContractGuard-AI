import { useState } from "react";
import { fileNameOnly, formatDate, isMissing, toSeverity } from "../lib/report";
import type { Severity } from "../lib/report";
import type { Contract } from "../lib/types";
import {
  Button,
  FileIcon,
  SectionHeader,
  Sheet,
  StatePanel,
  stagger,
  Tabs,
  TextField,
} from "../design-system";
import type { TabItem } from "../design-system";
import { RiskBadge } from "./RiskBadge";

interface HistoryTableProps {
  contracts: Contract[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}

type RiskFilter = "All" | Severity;

export const PAGE_SIZE = 10;

function show(value: string | null) {
  return value && !isMissing(value) ? value : <span className="ds-muted">—</span>;
}

export function HistoryTable({ contracts, loading, error, onRetry }: HistoryTableProps) {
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

  const allTabs: TabItem<RiskFilter>[] = [
    { value: "All", label: "All", count: contracts.length },
    { value: "High", label: "High", count: highCount },
    { value: "Medium", label: "Medium", count: countFor("Medium") },
    { value: "Low", label: "Low", count: countFor("Low") },
    { value: "Unknown", label: "Not assessed", count: countFor("Unknown") },
  ];
  // Hide empty levels, but keep "All" and the one currently selected.
  const riskTabs = allTabs.filter(
    (tab) => tab.value === "All" || tab.value === riskFilter || (tab.count ?? 0) > 0
  );
  const filtered = needle !== "" || riskFilter !== "All";

  const clearFilters = () => {
    setQuery("");
    setRiskFilter("All");
    setLimit(PAGE_SIZE);
  };

  let subtitle = "Every contract you analyze is saved here. Only you can see your history.";
  if (contracts.length > 0) {
    subtitle = `${contracts.length} contract${contracts.length === 1 ? "" : "s"} analyzed`;
    if (highCount > 0) subtitle += `, ${highCount} rated high risk`;
    subtitle += ". Only you can see them.";
  }

  return (
    <section className="history" aria-labelledby="history-title">
      <SectionHeader
        id="history-title"
        title="Your history"
        subtitle={subtitle}
        action={
          !loading && (
            <Button size="sm" onClick={onRetry}>
              Refresh
            </Button>
          )
        }
      />

      {!loading && !error && contracts.length > 0 && (
        <div className="history-filters">
          <TextField
            className="history-search"
            label="Search"
            type="search"
            placeholder="File name, contract type or party"
            value={query}
            onChange={(value) => {
              setQuery(value);
              setLimit(PAGE_SIZE);
            }}
            reserveErrorSpace={false}
          />
          <div className="history-risk">
            <span className="ds-field__label" id="risk-filter-label">
              Risk level
            </span>
            <Tabs
              mode="filter"
              label="Risk level"
              items={riskTabs}
              value={riskFilter}
              onChange={(value) => {
                setRiskFilter(value);
                setLimit(PAGE_SIZE);
              }}
            />
          </div>
        </div>
      )}

      {loading ? (
        <StatePanel busy>Loading your history…</StatePanel>
      ) : error ? (
        <StatePanel
          action={
            <Button size="sm" onClick={onRetry}>
              Try again
            </Button>
          }
        >
          Your history couldn't be loaded. The server may be starting up; try again in a minute.
        </StatePanel>
      ) : sorted.length === 0 ? (
        <StatePanel>No contracts analyzed yet. Upload one above and it will appear here.</StatePanel>
      ) : visible.length === 0 ? (
        <StatePanel
          action={
            <Button size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          }
        >
          Nothing in your history matches these filters.
        </StatePanel>
      ) : (
        <>
          {filtered && (
            <p className="history-count" aria-live="polite">
              {visible.length} of {contracts.length} match
            </p>
          )}
          <Sheet padding="none" className="table-card" enter>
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
                {visible.slice(0, limit).map((contract, index) => (
                  <tr key={contract.id} className="ds-fade-in" style={stagger(index % PAGE_SIZE)}>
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
          </Sheet>
          {visible.length > limit && (
            <div className="history-more">
              <span className="history-count">
                Showing {limit} of {visible.length}
              </span>
              <Button size="sm" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
                Show {Math.min(PAGE_SIZE, visible.length - limit)} more
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
