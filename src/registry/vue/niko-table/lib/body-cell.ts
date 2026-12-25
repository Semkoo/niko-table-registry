import type { CSSProperties } from "vue"
import type { RowData } from "@tanstack/vue-table"
import type { DataTableCell } from "../types"
import type { ColumnLayout } from "./use-column-layout"
import { ROW } from "./use-flash-and-scroll"

/** The keyframes are in `DataTableBodyRow.vue`. */
const FLASH: CSSProperties = { animation: "niko-row-flash 1.2s ease-out" }

/**
 * What the `<td>` of a cell needs in every kind of body: `v-bind` it. `flashing`
 * is the row's entry in the context's `flashing`.
 */
export function bodyCellAttrs(
  cell: DataTableCell<RowData>,
  layout: ColumnLayout,
  flashing?: ReadonlyMap<string, symbol>,
) {
  const box = layout.columns.get(cell.column.id)
  const isFlashing =
    !!flashing && (flashing.has(ROW) || flashing.has(cell.column.id))
  return {
    "data-col-id": cell.column.id,
    "data-flash": isFlashing ? "true" : undefined,
    style: isFlashing ? { ...box?.cellStyle, ...FLASH } : box?.cellStyle,
    class: [
      // A grouped cell keeps its button and its count in view.
      cell.getIsGrouped?.() ? "" : "truncate",
      box?.isPinned
        ? "bg-background group-hover:bg-muted/50 group-has-aria-expanded:bg-muted/50 group-data-[context-menu-open]:bg-muted/50 group-data-[state=selected]:bg-muted"
        : "",
    ],
  }
}
