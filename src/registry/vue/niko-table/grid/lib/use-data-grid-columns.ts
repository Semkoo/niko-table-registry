import { inject, type ComputedRef, type InjectionKey, type Ref } from "vue"
import type { GridColumns } from "./use-grid-columns"

/** A kind of column to pick from in the column menu. */
export interface GridColumnTypeOption {
  value: string
  label: string
  /** The choices a column gets when it changes to this type. */
  options?: readonly string[]
}

export interface DataGridColumnsContext {
  /** What `useGridColumns()` gave you. */
  columns: GridColumns
  /** The kinds of column to pick from. */
  columnTypes: ComputedRef<readonly GridColumnTypeOption[]>
  /** The column being renamed. Set it to open the dialog, or to `null`. */
  renameTarget: Ref<string | null>
  changeColumnType: (id: string, type: string) => void
}

export const dataGridColumnsKey: InjectionKey<DataGridColumnsContext> =
  Symbol("niko-grid-columns")

/** The columns of the `DataGridColumns` around this component. */
export function useDataGridColumns(): DataGridColumnsContext {
  const context = inject(dataGridColumnsKey, undefined)
  if (!context) {
    throw new Error("useDataGridColumns must be used within DataGridColumns")
  }
  return context
}
