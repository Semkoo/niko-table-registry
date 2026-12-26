import type { RowData } from "@tanstack/svelte-table"
import type { DataTableInstance } from "../types.js"
import { columnTitle } from "../lib/column-title.js"

/** Padding, the resize handle and a little room. */
const HEADER_CHROME = 28
/** The sort button next to the title. */
const SORT_BUTTON = 24

/**
 * The width each header's text needs, by column id, so a column that can be
 * resized never starts with its title cut off. Measured on a canvas, which
 * costs no layout, and never written to `columnSizing`.
 */
export function useHeaderMinWidths<TData extends RowData>(
  table: DataTableInstance<TData>,
  scrollContainer: () => HTMLElement | null,
) {
  // Read from the page once, when the table is mounted.
  const canvas = $derived.by(() => {
    const box = scrollContainer()
    const title =
      box?.querySelector('thead [data-slot="column-title"]') ??
      box?.querySelector("thead th[data-col-id]")
    const context = title && document.createElement("canvas").getContext("2d")
    if (context) {
      const { fontStyle, fontWeight, fontSize, fontFamily } =
        getComputedStyle(title)
      context.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`
    }
    return context
  })

  const widths = $derived.by((): ReadonlyMap<string, number> => {
    const found = new Map<string, number>()
    if (!table.options.enableColumnResizing || !canvas) return found
    for (const column of table.getVisibleLeafColumns()) {
      // The others keep their size, and often have no title to fit.
      if (!column.getCanResize()) continue
      const { meta, header } = column.columnDef
      // What `DataTableColumnTitle` shows, unless it gets its own `title`.
      const title =
        meta?.label ??
        (typeof header === "string" ? header : columnTitle(column, column.id))
      found.set(
        column.id,
        Math.ceil(canvas.measureText(title).width) +
          HEADER_CHROME +
          (column.getCanSort?.() ? SORT_BUTTON : 0),
      )
    }
    return found
  })

  return {
    get current() {
      return widths
    },
  }
}
