import type { RowData } from "@tanstack/svelte-table"
import { useDataTable } from "./use-data-table.svelte.js"

/**
 * The table, and its column with this `id` or `accessorKey`. Warns without
 * one. Read `column` where you use it: it follows new columns.
 */
export function useTableColumn<TData extends RowData>(
  accessorKey: () => string,
) {
  const { table } = useDataTable<TData>()
  const column = $derived.by(() => {
    const key = accessorKey()
    // Not the leaf columns: a grouped one that the table hides is still a column.
    const columns = table.getAllFlatColumns()
    return (
      columns.find(({ id }) => id === key) ??
      // The id of `user.city` is `user_city`.
      columns.find(
        ({ columnDef }) =>
          "accessorKey" in columnDef && columnDef.accessorKey === key,
      )
    )
  })
  $effect(() => {
    if (!column) {
      console.warn(
        `Column with accessorKey "${accessorKey()}" not found in table columns`,
      )
    }
  })
  return {
    table,
    get column() {
      return column
    },
  }
}
