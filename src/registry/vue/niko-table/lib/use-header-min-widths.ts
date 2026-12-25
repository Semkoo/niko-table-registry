import { shallowRef, watch, type Ref } from "vue"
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
): Ref<ReadonlyMap<string, number>> {
  const minWidths = shallowRef<ReadonlyMap<string, number>>(new Map())

  // A string, so it changes only when a header to measure does.
  const signature = () =>
    table.options.enableColumnResizing
      ? JSON.stringify(
          table
            .getVisibleLeafColumns()
            // The others keep their size, and often have no title to fit.
            .filter(column => column.getCanResize())
            .map(column => [
              column.id,
              headerLabel(column),
              column.getCanSort?.() ?? false,
            ]),
        )
      : "[]"

  watch(
    [scrollContainer, signature] as const,
    ([box, headers]) => {
      const columns = JSON.parse(headers) as [string, string, boolean][]
      if (!columns.length && !minWidths.value.size) return
      const title =
        box?.querySelector('thead [data-slot="column-title"]') ??
        box?.querySelector("thead th[data-col-id]")
      const canvas = title && document.createElement("canvas").getContext("2d")
      const next = new Map<string, number>()
      if (canvas) {
        const { fontStyle, fontWeight, fontSize, fontFamily } =
          getComputedStyle(title)
        canvas.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`
        for (const [id, label, canSort] of columns) {
          next.set(
            id,
            Math.ceil(canvas.measureText(label).width) +
              HEADER_CHROME +
              (canSort ? SORT_BUTTON : 0),
          )
        }
      }
      minWidths.value = next
    },
    { flush: "post" },
  )

  return minWidths
}
