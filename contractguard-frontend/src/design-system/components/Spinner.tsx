import { cx } from "../cx";

export interface SpinnerProps {
  size?: "sm" | "md";
  // "current" follows the text colour (for use inside buttons).
  tone?: "current" | "accent";
}

// Decorative: always pair it with visible text such as "Analyzing…".
export function Spinner({ size = "md", tone = "current" }: SpinnerProps) {
  return (
    <span
      className={cx("ds-spinner", `ds-spinner--${size}`, tone === "accent" && "ds-spinner--accent")}
      aria-hidden="true"
    />
  );
}
