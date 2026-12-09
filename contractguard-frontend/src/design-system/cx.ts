// Joins class names, skipping empty ones: cx("a", cond && "b") -> "a b"
export function cx(...names: Array<string | false | null | undefined>): string {
  return names.filter(Boolean).join(" ");
}

// Inline style that delays an entering item by its place in a list.
// Use with the ds-enter / ds-enter-fast classes.
export function stagger(index: number): import("react").CSSProperties {
  return { "--ds-stagger": index } as import("react").CSSProperties;
}
