import { useId, useState } from "react";
import type { InputHTMLAttributes, ReactNode } from "react";
import { cx } from "../cx";

export interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "id"> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  // Something inside the field's line, on the right (e.g. Show password).
  trailing?: ReactNode;
  // Keep a line free for errors so the form doesn't jump when one appears.
  reserveErrorSpace?: boolean;
}

// An underlined field, like a line on a printed form.
export function TextField({
  label,
  value,
  onChange,
  error,
  hint,
  trailing,
  reserveErrorSpace = true,
  className,
  ...rest
}: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = cx(hint && hintId, error && errorId) || undefined;

  return (
    <div className={cx("ds-field", error && "ds-field--invalid", className)}>
      <label htmlFor={id} className="ds-field__label">
        {label}
      </label>
      <div className="ds-field__control">
        <input
          id={id}
          className={cx("ds-field__input", Boolean(trailing) && "ds-field__input--with-trailing")}
          value={value}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
          {...rest}
        />
        {trailing && <div className="ds-field__trailing">{trailing}</div>}
      </div>
      {hint && (
        <p id={hintId} className="ds-field__hint">
          {hint}
        </p>
      )}
      {(error || reserveErrorSpace) && (
        <p id={errorId} className="ds-field__error">
          {error}
        </p>
      )}
    </div>
  );
}

export type PasswordFieldProps = Omit<TextFieldProps, "type" | "trailing">;

export function PasswordField(props: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <TextField
      {...props}
      type={visible ? "text" : "password"}
      trailing={
        <button
          type="button"
          className="ds-field__toggle"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
        >
          {visible ? "Hide" : "Show"}
        </button>
      }
    />
  );
}
