import type { ReactNode } from "react";
import { cx } from "../cx";

// Stamps: high = red pen, medium = highlighter, low = green, neutral = grey.
export type BadgeTone = "high" | "medium" | "low" | "neutral";

export interface BadgeProps {
  tone?: BadgeTone;
  size?: "sm" | "lg";
  children: ReactNode;
}

export function Badge({ tone = "neutral", size = "sm", children }: BadgeProps) {
  return <span className={cx("ds-badge", `ds-badge--${tone}`, `ds-badge--${size}`)}>{children}</span>;
}

export function Count({ children }: { children: ReactNode }) {
  return <span className="ds-count">{children}</span>;
}
