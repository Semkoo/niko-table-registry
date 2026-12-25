import { defineComponent, type PropType } from "vue"
import { flexRender, type RowData } from "@tanstack/vue-table"
import type { DataTableCell as Cell } from "../types"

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
  setup: props => () =>
    flexRender(props.cell.column.columnDef.cell, props.cell.getContext()),
})
