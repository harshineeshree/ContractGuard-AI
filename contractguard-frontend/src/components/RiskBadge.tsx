import type { Severity } from "../lib/report";

interface RiskBadgeProps {
  level: Severity;
  size?: "sm" | "lg";
  suffix?: string;
}

export function RiskBadge({ level, size = "sm", suffix = "" }: RiskBadgeProps) {
  const label = level === "Unknown" ? "Not assessed" : `${level}${suffix}`;

  return (
    <span className={`badge badge--${level.toLowerCase()} badge--${size}`}>
      <span className="badge-dot" aria-hidden="true" />
      {label}
    </span>
  );
}
