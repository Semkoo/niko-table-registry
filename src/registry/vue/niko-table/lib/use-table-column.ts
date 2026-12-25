import { computed, watchEffect } from "vue"
import type { RowData } from "@tanstack/vue-table"
import { useDataTable } from "./use-data-table"

/** The table, and its column with this `accessorKey` or `id`. Warns without one. */
export function useTableColumn<TData extends RowData>(
  accessorKey: () => string,
) {
  const { table } = useDataTable<TData>()
  // Not the leaf columns: a grouped one that the table hides is still a column.
  const column = computed(() =>
    table.getAllFlatColumns().find(({ id }) => id === accessorKey()),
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
