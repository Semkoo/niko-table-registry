import { defineComponent, h, type PropType } from "vue"
import { flexRender, type RowData } from "@tanstack/vue-table"
import type { DataTableCell as Cell } from "../types"
import DataTableGroupedCell from "./DataTableGroupedCell.vue"

/**
 * What a column draws in one cell. Its own component, so a cell that reads
 * table state (a checkbox) redraws without its row.
 */
export const DataTableCell = defineComponent({
  name: "DataTableCell",
  props: {
    cell: { type: Object as PropType<Cell<RowData>>, required: true },
    /**
     * Never read: new rows redraw every cell. An array copied after an edit in
     * place holds the same row objects, so `cell` alone would not change.
     */
    data: {
      type: Array as unknown as PropType<readonly RowData[]>,
      required: true,
    },
  },
  setup: props => () => {
    const { cell } = props
    const { columnDef } = cell.column
    const context = cell.getContext()
    // Only while rows are grouped: a parent in a tree counts as aggregated too,
    // and would lose its own cells.
    if (context.table.atoms.grouping?.get().length) {
      if (cell.getIsPlaceholder()) return null
      if (cell.getIsGrouped()) return h(DataTableGroupedCell, { cell })
      if (cell.getIsAggregated()) {
        return flexRender(columnDef.aggregatedCell ?? columnDef.cell, context)
      }
    }
    return flexRender(columnDef.cell, context)
  },
})
