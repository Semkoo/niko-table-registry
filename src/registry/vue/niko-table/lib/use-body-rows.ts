import { computed, inject } from "vue"
import type { RowData } from "@tanstack/vue-table"
import DataTableBodyRow from "../core/DataTableBodyRow.vue"
import type { DataTableRow } from "../types"
import { rowDragKey, withDragged } from "./drag"
import { useDataTable } from "./use-data-table"

/** The rows a body draws, and with what. A dragged row is where it is over. */
export function useBodyRows() {
  const { table, isLoading } = useDataTable()
  const drag = inject(rowDragKey, undefined)

  const rows = computed((): DataTableRow<RowData>[] =>
    isLoading.value
      ? []
      : withDragged(table.getRowModel().rows, drag?.dragged.value),
  )

  return {
    rows,
    BodyRow: drag?.Row ?? DataTableBodyRow,
    draggedIndex: computed(() => drag?.dragged.value?.index),
  }
}
