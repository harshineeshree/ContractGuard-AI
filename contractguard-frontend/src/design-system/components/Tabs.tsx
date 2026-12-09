import { useRef } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { cx } from "../cx";
import { panelId, tabId } from "../ids";

export interface TabItem<T extends string> {
  value: T;
  label: ReactNode;
  count?: number;
}

export interface TabsProps<T extends string> {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  // Accessible name for the whole set.
  label: string;
  // tabs: switches between panels (arrow keys move between tabs).
  // filter: a row of toggle buttons that narrow a list.
  mode?: "tabs" | "filter";
  // Needed in tabs mode so each tab can point at its panel.
  idPrefix?: string;
  className?: string;
}


export function Tabs<T extends string>({
  items,
  value,
  onChange,
  label,
  mode = "tabs",
  idPrefix = "tabs",
  className,
}: TabsProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const isTabs = mode === "tabs";

  // Arrow keys, Home and End move between tabs (WAI-ARIA tabs pattern).
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!isTabs) return;
    const last = items.length - 1;
    const next =
      event.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : event.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : null;
    if (next === null) return;
    event.preventDefault();
    refs.current[next]?.focus();
    onChange(items[next].value);
  };

  return (
    <div
      className={cx("ds-tabs", className)}
      role={isTabs ? "tablist" : "group"}
      aria-label={label}
    >
      {items.map((item, index) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            className="ds-tab"
            onClick={() => onChange(item.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            {...(isTabs
              ? {
                  role: "tab",
                  id: tabId(idPrefix, item.value),
                  "aria-selected": selected,
                  "aria-controls": panelId(idPrefix, item.value),
                  tabIndex: selected ? 0 : -1,
                }
              : { "aria-pressed": selected })}
          >
            {item.label}
            {/* The space keeps screen readers from running label and count together. */}
            {item.count !== undefined && (
              <>
                {" "}
                <span className="ds-tab__count">{item.count}</span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
