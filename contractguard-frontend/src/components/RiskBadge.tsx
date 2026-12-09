import { Badge } from "../design-system";
import type { BadgeTone } from "../design-system";
import type { Severity } from "../lib/report";

const TONE: Record<Severity, BadgeTone> = {
  High: "high",
  Medium: "medium",
  Low: "low",
  Unknown: "neutral",
};

interface RiskBadgeProps {
  level: Severity;
  size?: "sm" | "lg";
  suffix?: string;
}

export function RiskBadge({ level, size = "sm", suffix = "" }: RiskBadgeProps) {
  return (
    <Badge tone={TONE[level]} size={size}>
      {level === "Unknown" ? "Not assessed" : `${level}${suffix}`}
    </Badge>
  );
}
