import type { CSSProperties } from "vue"
import type { RowData } from "@tanstack/vue-table"
import type { DataTableColumn } from "../types"

const line = "0 0 0 color-mix(in oklab, var(--foreground) 40%, transparent)"
const shade =
  "0 8px -2px color-mix(in oklab, var(--foreground) 14%, transparent)"

/** What keeps a pinned column in place while the others scroll under it. */
export function getCommonPinningStyles<TData extends RowData, TValue>(
  column: DataTableColumn<TData, TValue>,
  isHeader = false,
): CSSProperties {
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
    minWidth: width,
    maxWidth: width,
    zIndex: isHeader ? 20 : 10,
    backgroundColor: "var(--background)",
    // A shadow and not a border: some browsers paint the scrolled cells over a
    // sticky cell's border. `--border` is too faint to tell the two apart.
    boxShadow: isStart
      ? `inset -2px ${line}, 4px ${shade}`
      : `inset 2px ${line}, -4px ${shade}`,
  }
}
