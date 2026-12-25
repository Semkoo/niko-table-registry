import { inject, type ComputedRef, type InjectionKey } from "vue"
import type { RowData } from "@tanstack/vue-table"
import type { DataTableColumns, DataTableInstance } from "../types"

export interface DataTableContext<TData extends RowData> {
  /**
   * The TanStack table. Read it in a template, a `computed` or a watcher and
   * Vue tracks what you read; a state slice is `table.atoms.sorting.get()`.
   */
  table: DataTableInstance<TData>
  columns: ComputedRef<DataTableColumns<TData>>
  isLoading: ComputedRef<boolean>
  /**
   * Toggle a row's selection. With `shiftKey`, selects every row between the
   * last toggled one and this one, in the order shown.
   */
  toggleRowSelection: (rowId: string, shiftKey: boolean) => void
}

// The context is generic, an injection key is not: `useDataTable<TData>()`
// puts the row type back.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const dataTableKey: InjectionKey<DataTableContext<any>> =
  Symbol("niko-table")

/** The table of the `DataTableRoot` around this component. */
export function useDataTable<TData extends RowData>(): DataTableContext<TData> {
  const context = inject(dataTableKey, undefined)
  if (!context) {
    throw new Error("useDataTable must be used within DataTableRoot")
  }
  return context as DataTableContext<TData>
}
