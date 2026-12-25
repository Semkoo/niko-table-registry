import { Fragment, h, type VNode } from "vue"
import type { RowData } from "@tanstack/vue-table"
import type {
  DataTableCellContext,
  DataTableColumnDef,
  DataTableHeaderContext,
} from "../types"

type Slot<Props> = ((props: Props) => VNode[]) | undefined

/** The slots of `DataTableRoot` that draw columns, by column id. */
export interface DataTableColumnSlots<TData extends RowData> {
  /** Every header that is plain text. */
  header?: Slot<DataTableHeaderContext<TData>>
  [cell: `${string}-cell`]: Slot<DataTableCellContext<TData>>
  /** A group row's own cell, such as the sum of its rows. */
  [aggregated: `${string}-aggregated`]: Slot<DataTableCellContext<TData>>
  [header: `${string}-header`]: Slot<DataTableHeaderContext<TData>>
}

/** Looked up on each draw: the parent may pass a new function. */
const draw =
  <Props>(slot: () => Slot<Props>) =>
  (props: Props) =>
    h(Fragment, slot()?.(props))

/**
 * The column with its slots as `cell` and `header`, so every body draws them
 * the way it draws any column.
 */
export function withColumnSlots<TData extends RowData>(
  column: DataTableColumnDef<TData>,
  slots: DataTableColumnSlots<TData>,
): DataTableColumnDef<TData> {
  const { accessorKey } = column as { accessorKey?: string }
  // TanStack's own id for a nested key: `user.city` is `user_city`.
  const id = column.id ?? accessorKey?.replaceAll(".", "_")
  const isGroup = "columns" in column && !!column.columns?.length
  const cell = slots[`${id}-cell`]
  const aggregated = slots[`${id}-aggregated`]
  const header =
    slots[`${id}-header`] ??
    (isGroup || typeof column.header === "function" ? undefined : slots.header)

  return {
    ...column,
    ...(cell && { cell: draw(() => slots[`${id}-cell`]) }),
    ...(aggregated && {
      aggregatedCell: draw(() => slots[`${id}-aggregated`]),
    }),
    ...(header && {
      header: draw(() => slots[`${id}-header`] ?? slots.header),
    }),
  } as DataTableColumnDef<TData>
}
