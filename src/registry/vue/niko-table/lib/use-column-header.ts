import { inject, type InjectionKey } from "vue"
import type { RowData } from "@tanstack/vue-table"
import type { DataTableColumn } from "../types"

export interface ColumnHeaderContext<TData extends RowData, TValue> {
  /** Read it where you use it (`header.column`): it follows new columns. */
  readonly column: DataTableColumn<TData, TValue>
}

// The context is generic, an injection key is not: `useColumnHeader<TData>()`
// puts the row type back.
export const columnHeaderKey: InjectionKey<
  ColumnHeaderContext<RowData, unknown>
> = Symbol("niko-table-column-header")

/** The column of the header this component is in, or `undefined` outside one. */
export function useOptionalColumnHeader<TData extends RowData, TValue>():
  ColumnHeaderContext<TData, TValue> | undefined {
  return inject(columnHeaderKey, undefined) as unknown as
    ColumnHeaderContext<TData, TValue> | undefined
}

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
