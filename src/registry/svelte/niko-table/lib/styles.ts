import type { RowData } from "@tanstack/svelte-table"
import type { DataTableColumn } from "../types.js"

/** A `style` attribute, without the lengths that are not there. */
export const toStyle = (styles: Record<string, string | number | undefined>) =>
  Object.entries(styles)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => `${name}:${value}`)
    .join(";") || undefined

const line = "0 0 0 color-mix(in oklab, var(--foreground) 40%, transparent)"
const shade =
  "0 8px -2px color-mix(in oklab, var(--foreground) 14%, transparent)"

/** What keeps a pinned column in place while the others scroll under it. */
export function getCommonPinningStyles<TData extends RowData, TValue>(
  column: DataTableColumn<TData, TValue>,
  isHeader = false,
): Record<string, string | number | undefined> {
  const side = column.getIsPinned()
  if (!side) return {}
  const isStart = side === "start"
  const width = `${column.getSize()}px`

  return {
    position: "sticky",
    top: isHeader ? 0 : undefined,
    left: isStart ? `${column.getStart("start")}px` : undefined,
    right: isStart ? undefined : `${column.getAfter("end")}px`,
    width,
    "min-width": width,
    "max-width": width,
    "z-index": isHeader ? 20 : 10,
    "background-color": "var(--background)",
    // A shadow and not a border: some browsers paint the scrolled cells over a
    // sticky cell's border. `--border` is too faint to tell the two apart.
    "box-shadow": isStart
      ? `inset -2px ${line}, 4px ${shade}`
      : `inset 2px ${line}, -4px ${shade}`,
  }
}
