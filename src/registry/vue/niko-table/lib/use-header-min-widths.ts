import { computed, type ComputedRef, type Ref } from "vue"
import type { RowData } from "@tanstack/vue-table"
import type { DataTableColumn, DataTableInstance } from "../types"
import { formatLabel } from "./format"

/** Padding, the resize handle and a little room. */
const HEADER_CHROME = 28
/** The sort button next to the title. */
const SORT_BUTTON = 24

/** What `DataTableColumnTitle` shows, unless it gets its own `title`. */
function headerLabel<TData extends RowData>(column: DataTableColumn<TData>) {
  const { meta, header } = column.columnDef
  return (
    meta?.label ??
    (typeof header === "string" ? header : formatLabel(column.id))
  )
}

/**
 * The width each header's text needs, by column id, so a column that can be
 * resized never starts with its title cut off. Measured on a canvas, which
 * costs no layout, and never written to `columnSizing`.
 */
export function useHeaderMinWidths<TData extends RowData>(
  table: DataTableInstance<TData>,
  scrollContainer: Ref<HTMLElement | null>,
): ComputedRef<ReadonlyMap<string, number>> {
  // Read from the page once, when the table is mounted.
  const canvas = computed(() => {
    const box = scrollContainer.value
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

  return computed(() => {
    const widths = new Map<string, number>()
    if (!table.options.enableColumnResizing || !canvas.value) return widths
    for (const column of table.getVisibleLeafColumns()) {
      // The others keep their size, and often have no title to fit.
      if (!column.getCanResize()) continue
      widths.set(
        column.id,
        Math.ceil(canvas.value.measureText(headerLabel(column)).width) +
          HEADER_CHROME +
          (column.getCanSort?.() ? SORT_BUTTON : 0),
      )
    }
    return widths
  })
}
