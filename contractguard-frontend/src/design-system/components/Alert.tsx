import type { ReactNode } from "react";
import { cx } from "../cx";
import { AlertIcon, CheckIcon, CloseIcon } from "../icons";
import { IconButton } from "./IconButton";

export type AlertTone = "danger" | "success" | "info";

export interface AlertProps {
  tone?: AlertTone;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
  // "inline" sits inside a form; "sheet" floats on the desk as its own note.
  variant?: "inline" | "sheet";
  className?: string;
}

const ICONS = { danger: AlertIcon, success: CheckIcon, info: AlertIcon };

// A note in the margin: a coloured rule on the left, never the whole box.
export function Alert({
  tone = "info",
  title,
  children,
  action,
  onDismiss,
  dismissLabel = "Dismiss",
  variant = "sheet",
  className,
}: AlertProps) {
  const Icon = ICONS[tone];

  return (
    <div
      className={cx("ds-alert", `ds-alert--${tone}`, `ds-alert--${variant}`, "ds-enter-fast", className)}
      role={tone === "danger" ? "alert" : "status"}
    >
      {variant === "sheet" && (
        <span className="ds-alert__icon">
          <Icon size={20} />
        </span>
      )}
      <div className="ds-alert__body">
        {title && <p className="ds-alert__title">{title}</p>}
        {children && <div className="ds-alert__text">{children}</div>}
        {action && <div className="ds-alert__action">{action}</div>}
      </div>
      {onDismiss && (
        <IconButton label={dismissLabel} onClick={onDismiss}>
          <CloseIcon size={16} />
        </IconButton>
      )}
    </div>
  );
}
