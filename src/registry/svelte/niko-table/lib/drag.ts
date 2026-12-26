/**
 * How the header and the bodies let their cells and rows be dragged. They know
 * only this file, so a table without it loads no drag and drop.
 */
import type { Component, ComponentProps } from "svelte"
import type { RowData } from "@tanstack/svelte-table"
import type { TableHead } from "#lib/components/ui/table/index.js"
import type DataTableBodyRow from "../core/data-table-body-row.svelte"

/** The dragged row, and the place it is over. */
export type DraggedRow = { id: string; index: number }

export interface RowDrag<TData extends RowData> {
  /** Drawn in place of `DataTableBodyRow`, with the same props. */
  readonly Row: Component<ComponentProps<typeof DataTableBodyRow<TData>>>
  readonly dragged: DraggedRow | undefined
}
/** The context of a `RowDrag`. */
export const rowDragKey = Symbol("niko-table-row-drag")

/** Drawn in place of `TableHead`, for a column. */
export type DragHead = Component<
  Omit<ComponentProps<typeof TableHead>, "ref"> & { "data-col-id": string }
>
/** The context of a `DragHead`. */
export const dragHeadKey = Symbol("niko-table-drag-head")

/** The rows with the dragged one where it is over. */
export function withDragged<TRow extends { id: string }>(
  rows: TRow[],
  dragged: DraggedRow | undefined,
) {
  const from = dragged ? rows.findIndex(row => row.id === dragged.id) : -1
  return dragged && from !== -1 ? moveItem(rows, from, dragged.index) : rows
}

export function moveItem<T>(items: readonly T[], from: number, to: number) {
  const next = [...items]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}
