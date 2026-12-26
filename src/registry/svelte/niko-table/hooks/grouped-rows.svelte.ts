import { getContext, setContext, type Snippet } from "svelte"
import type { RowData } from "@tanstack/svelte-table"
import type { DataTableRow } from "../types.js"

/** A group row. Read it as `group.count`: each one is a getter. */
export interface DataTableGroupRow<TData extends RowData = RowData> {
  /** The grouped row itself. */
  readonly row: DataTableRow<TData>
  /** What the rows under it share. */
  readonly groupValue: unknown
  /** `groupValue` as text, empty for `null` and `undefined`. */
  readonly groupLabel: string
  /** How many rows it holds, in its sub-groups too. */
  readonly count: number
  readonly isExpanded: boolean
  /** Place among the rows shown. */
  readonly displayIndex: number
  toggle: () => void
}

/** What a nested `DataTableGroupedRows` asks for. */
export interface GroupedRowsSetup<TData extends RowData> {
  readonly enabledFor: ((row: DataTableRow<TData>) => boolean) | undefined
  /** Draws the group's cells. Left out: the built-in ones. */
  readonly children: Snippet<[DataTableGroupRow<TData>]> | undefined
}

const groupRowKey = Symbol("niko-table-group-row")

export const setGroupRow = <TData extends RowData>(
  group: DataTableGroupRow<TData>,
) => setContext(groupRowKey, group)

/** The group a component inside `DataTableGroupedRows` draws. */
export function useDataTableGroupRow<
  TData extends RowData = RowData,
>(): DataTableGroupRow<TData> {
  const group = getContext<DataTableGroupRow<TData> | undefined>(groupRowKey)
  if (!group) {
    throw new Error(
      "useDataTableGroupRow must be used inside <DataTableGroupedRows>. " +
        "Nest your group-row component as its child.",
    )
  }
  return group
}

/** The rows a group holds, not its sub-groups. */
export const countGroupRows = <TData extends RowData>(
  row: DataTableRow<TData>,
): number =>
  row.subRows.reduce(
    (count, sub) => count + (sub.getIsGrouped() ? countGroupRows(sub) : 1),
    0,
  )
