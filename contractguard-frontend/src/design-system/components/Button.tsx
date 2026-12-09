import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "../cx";
import { Spinner } from "./Spinner";

export type ButtonVariant = "primary" | "secondary" | "outline" | "link";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  // primary: dark ink, one per view. secondary: teal outline.
  // outline: neutral outline (e.g. Continue with Google). link: inline text action.
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  // Shows a spinner, disables the button and sets aria-busy.
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({
  variant = "secondary",
  size = "md",
  block = false,
  loading = false,
  icon,
  className,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        "ds-button",
        `ds-button--${variant}`,
        `ds-button--${size}`,
        block && "ds-button--block",
        className
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Spinner size="sm" /> : icon}
      {children}
    </button>
  );
}
