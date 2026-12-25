import type { RowData } from "@tanstack/vue-table"
import type { DataTableColumn } from "../types"
import { formatLabel } from "./format"

/** A column's title: the one given, its `meta.label`, or its id in words. */
export function columnTitle<TData extends RowData, TValue>(
  column: DataTableColumn<TData, TValue> | undefined,
  id: string,
  title?: string,
): string {
  return title || (column?.columnDef.meta?.label ?? formatLabel(id))
}
