import { inject, type InjectionKey } from "vue"
import type { RowData } from "@tanstack/vue-table"
import type { DataTableColumn } from "../types"

export interface ColumnHeaderContext<TData extends RowData, TValue> {
  /** Read it where you use it (`header.column`): it follows new columns. */
  readonly column: DataTableColumn<TData, TValue>
}

export const columnHeaderKey: InjectionKey<
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- generic context, untyped key
  ColumnHeaderContext<any, any>
> = Symbol("niko-table-column-header")

/** The column of the header this component is in, or `undefined` outside one. */
export function useOptionalColumnHeader<TData extends RowData, TValue>():
  ColumnHeaderContext<TData, TValue> | undefined {
  return inject(columnHeaderKey, undefined)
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
