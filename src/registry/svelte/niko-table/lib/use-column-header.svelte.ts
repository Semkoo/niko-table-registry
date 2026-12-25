import { getContext, setContext } from "svelte"
import type { RowData } from "@tanstack/svelte-table"
import type { DataTableColumn } from "../types.js"

export interface ColumnHeaderContext<TData extends RowData, TValue> {
  /** Read it where you use it (`header.column`): it follows new columns. */
  readonly column: DataTableColumn<TData, TValue>
}

const columnHeaderKey = Symbol("niko-table-column-header")

export const setColumnHeader = <TData extends RowData, TValue>(
  context: ColumnHeaderContext<TData, TValue>,
) => setContext(columnHeaderKey, context)

/** The column of the header this component is in, or `undefined` outside one. */
export const useOptionalColumnHeader = <TData extends RowData, TValue>() =>
  getContext<ColumnHeaderContext<TData, TValue> | undefined>(columnHeaderKey)

/** The column of the header this component is in. */
export function useColumnHeader<
  TData extends RowData,
  TValue,
>(): ColumnHeaderContext<TData, TValue> {
  const context = useOptionalColumnHeader<TData, TValue>()
  if (!context) {
    throw new Error(
      "useColumnHeader must be used within DataTableColumnHeaderRoot",
    )
  }
  return context
}
