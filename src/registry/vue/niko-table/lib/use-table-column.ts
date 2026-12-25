import { computed, watchEffect } from "vue"
import type { RowData } from "@tanstack/vue-table"
import { useDataTable } from "./use-data-table"

/** The table, and its column with this `accessorKey` or `id`. Warns without one. */
export function useTableColumn<TData extends RowData>(
  accessorKey: () => string,
) {
  const { table } = useDataTable<TData>()
  const column = computed(() =>
    table.getAllLeafColumns().find(({ id }) => id === accessorKey()),
  )
  watchEffect(() => {
    if (!column.value) {
      console.warn(
        `Column with accessorKey "${accessorKey()}" not found in table columns`,
      )
    }
  })
  return { table, column }
}
