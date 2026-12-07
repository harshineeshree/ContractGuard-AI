// Turns the plain-text report from POST /api/contracts/analyze into
// structured data the UI can lay out. The report format comes from
// contractguard_agent/report_generator.py: "Label:" on one line, value below.

export type Severity = "High" | "Medium" | "Low" | "Unknown";

export interface Risk {
  title: string;
  severity: Severity;
  evidence: string;
  explanation: string;
}

export interface ParsedReport {
  field: (label: string) => string;
  riskLevel: Severity;
  status: string;
  risks: Risk[];
}

export const NOT_SPECIFIED = "Not specified";

const LABEL_LINE = /^([A-Za-z][A-Za-z ]*):\s*$/;
const RULE_LINE = /^[-=]{4,}\s*$/;

function readFields(text: string): Map<string, string> {
  const fields = new Map<string, string>();
  let label: string | null = null;
  let value: string[] = [];

  const flush = () => {
    if (label !== null) {
      fields.set(label.toLowerCase(), value.join("\n").trim());
    }
    label = null;
    value = [];
  };

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const labelMatch = line.match(LABEL_LINE);

    if (labelMatch) {
      flush();
      label = labelMatch[1];
    } else if (RULE_LINE.test(line)) {
      flush();
    } else if (label !== null) {
      value.push(line);
    }
  }

  flush();
  return fields;
}

export function toSeverity(value: string | null | undefined): Severity {
  const v = (value ?? "").toLowerCase();
  if (v.includes("high") || v.includes("critical")) return "High";
  if (v.includes("medium") || v.includes("moderate")) return "Medium";
  if (v.includes("low")) return "Low";
  return "Unknown";
}

export const SEVERITY_ORDER: Record<Severity, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
  Unknown: 3,
};

export function isMissing(value: string | null | undefined): boolean {
  return /^(not specified|not assessed|unknown|none|n\/a)?$/i.test(
    (value ?? "").trim()
  );
}

export function parseReport(report: string): ParsedReport {
  const [head, riskPart = ""] = report.split(/^Detected Risks:\s*$/m);
  const fields = readFields(head);

  const field = (label: string) => {
    const v = fields.get(label.toLowerCase());
    return v ? v : NOT_SPECIFIED;
  };

  const risks: Risk[] = riskPart
    .split(/^\s*Risk \d+:\s*$/m)
    .slice(1)
    .map((chunk) => {
      const f = readFields(chunk);
      return {
        title: f.get("risk") || "Unnamed risk",
        severity: toSeverity(f.get("severity")),
        evidence: f.get("evidence") ?? "",
        explanation: f.get("explanation") ?? "",
      };
    })
    .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

  return {
    field,
    riskLevel: toSeverity(fields.get("overall risk level")),
    status: field("Contract Status"),
    risks,
  };
}

// "C:\\uploads\\contracts\\nda.pdf" or "/srv/contracts/nda.pdf" -> "nda.pdf"
export function fileNameOnly(path: string): string {
  return path.split(/[\\/]/).pop() || path;
}

export function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
