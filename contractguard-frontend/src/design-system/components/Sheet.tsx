import type { CSSProperties, HTMLAttributes } from "react";
import { cx } from "../cx";

export interface SheetProps extends HTMLAttributes<HTMLElement> {
  // The element to render; "li" for a sheet inside a list.
  as?: "section" | "article" | "div" | "aside" | "li";
  // sheet: lies on the desk. raised: the main sheet of a view (forms).
  elevation?: "sheet" | "raised";
  padding?: "none" | "md" | "lg";
  // Rise into place when it appears; stagger delays it in a list.
  enter?: boolean;
  stagger?: number;
}

export function Sheet({
  as: Tag = "div",
  elevation = "sheet",
  padding = "md",
  enter = false,
  stagger,
  className,
  style,
  ...rest
}: SheetProps) {
  const staggerStyle =
    stagger === undefined ? style : ({ ...style, "--ds-stagger": stagger } as CSSProperties);

  return (
    <Tag
      className={cx(
        "ds-sheet",
        `ds-sheet--${elevation}`,
        `ds-sheet--pad-${padding}`,
        enter && "ds-enter",
        className
      )}
      style={staggerStyle}
      {...rest}
    />
  );
}
