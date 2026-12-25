/**
 * How the header and the bodies let their cells and rows be dragged. They know
 * only this file, so a table without it loads no drag and drop.
 */
import type { Component, InjectionKey, ShallowRef } from "vue"
import type { RowData } from "@tanstack/vue-table"
import type { DataTableRow } from "../types"

export interface BodyRowProps {
  row: DataTableRow<RowData>
  /** Place among the rows shown, after sorting and filtering. */
  displayIndex: number
  data: readonly RowData[]
  isSelected: boolean
  isExpanded: boolean
  isClickable: boolean
  cellClass?(row: RowData, columnId: string): string | undefined
}

export interface RowDrag {
  /** Drawn in place of `DataTableBodyRow`, with the same props. */
  Row: Component<BodyRowProps>
  /** The dragged row, and the place it is over. */
  dragged: ShallowRef<{ id: string; index: number } | undefined>
}
export const rowDragKey: InjectionKey<RowDrag> = Symbol("niko-table-row-drag")

/** Drawn in place of `TableHead`, for a column. */
export const dragHeadKey: InjectionKey<Component> = Symbol(
  "niko-table-drag-head",
)

/** The rows with the dragged one where it is over. */
export function withDragged<TRow extends { id: string }>(
  rows: TRow[],
  dragged: RowDrag["dragged"]["value"],
) {
  const from = dragged ? rows.findIndex(row => row.id === dragged.id) : -1
  return dragged && from !== -1 ? moveItem(rows, from, dragged.index) : rows
}

export function moveItem<T>(items: readonly T[], from: number, to: number) {
  const next = [...items]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}
