import type { RowData } from "@tanstack/svelte-table"
import type { DataTableColumn } from "../types.js"
import { formatLabel } from "./format.js"

/** A column's title: the one given, its `meta.label`, or its id in words. */
export function columnTitle<TData extends RowData, TValue>(
  column: DataTableColumn<TData, TValue> | undefined,
  id: string,
  title?: string,
): string {
  return title || (column?.columnDef.meta?.label ?? formatLabel(id))
}
