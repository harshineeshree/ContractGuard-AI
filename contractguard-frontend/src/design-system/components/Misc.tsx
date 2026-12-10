import type { ReactNode } from "react";
import { cx } from "../cx";
import { Sheet } from "./Sheet";
import { Spinner } from "./Spinner";

// ---------------------------------------------------------------------------
// ProgressBar: indeterminate, for work with no known length.
// ---------------------------------------------------------------------------

export function ProgressBar({ label }: { label: string }) {
  return (
    <div className="ds-progress" role="progressbar" aria-label={label}>
      <span className="ds-progress__bar" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// SignHere: the yellow flag that marks a view's main action.
// ---------------------------------------------------------------------------

export function SignHere({
  label = "SIGN HERE",
  show = true,
  children,
}: {
  label?: string;
  show?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="ds-sign">
      {show && (
        <span className="ds-flag" aria-hidden="true">
          {label}
        </span>
      )}
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Highlight: a highlighter stroke. sweep draws it in once on arrival.
// ---------------------------------------------------------------------------

export function Highlight({ children, sweep = false }: { children: ReactNode; sweep?: boolean }) {
  return <mark className={cx("ds-highlight", sweep && "ds-highlight--sweep")}>{children}</mark>;
}

// ---------------------------------------------------------------------------
// SectionHeader: eyebrow, title, subtitle and an optional action.
// ---------------------------------------------------------------------------

export interface SectionHeaderProps {
  title: ReactNode;
  id?: string;
  eyebrow?: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  // section: page-level heading. card: heading inside a sheet.
  size?: "section" | "card";
  level?: 2 | 3;
  // Shorten a long single-line subtitle (e.g. a file name) with "…".
  truncateSubtitle?: boolean;
}

export function SectionHeader({
  title,
  id,
  eyebrow,
  subtitle,
  action,
  size = "section",
  level = 2,
  truncateSubtitle = false,
}: SectionHeaderProps) {
  const Heading = level === 3 ? "h3" : "h2";

  return (
    <div className={cx("ds-section-header", `ds-section-header--${size}`)}>
      <div className="ds-section-header__text">
        {eyebrow && <p className="ds-eyebrow">{eyebrow}</p>}
        <Heading id={id} className="ds-section-header__title">
          {title}
        </Heading>
        {subtitle && (
          <p
            className={cx(
              "ds-section-header__subtitle",
              truncateSubtitle && "ds-section-header__subtitle--truncate"
            )}
            title={truncateSubtitle && typeof subtitle === "string" ? subtitle : undefined}
          >
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="ds-section-header__action">{action}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// StatePanel: loading, empty and error states for a list.
// ---------------------------------------------------------------------------

export function StatePanel({
  children,
  action,
  busy = false,
}: {
  children: ReactNode;
  action?: ReactNode;
  busy?: boolean;
}) {
  return (
    <Sheet className="ds-state" aria-busy={busy || undefined} enter>
      {busy && <Spinner tone="accent" />}
      <p>{children}</p>
      {action}
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Checklist: rules that tick off as they are met (password rules).
// ---------------------------------------------------------------------------

export function Checklist({
  label,
  items,
}: {
  label: string;
  items: { id: string; label: ReactNode; done: boolean }[];
}) {
  return (
    <ul className="ds-checklist" aria-label={label}>
      {items.map((item) => (
        <li key={item.id} className={cx(item.done && "is-done")}>
          <span className="visually-hidden">{item.done ? "Done: " : "Not yet: "}</span>
          {item.label}
        </li>
      ))}
    </ul>
  );
}
