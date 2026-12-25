import { computed, watch, type ComputedRef } from "vue"
import type { DataTableRow } from "../../types"
import {
  emptyCell,
  sameBounds,
  type CellState,
  type GridRow,
  type SelectionBounds,
} from "../types/grid-cell"
import type { DataGridState } from "./use-data-grid"

export interface GridDisplay<TRow extends GridRow> {
  grid: DataGridState<TRow>
  rows: ComputedRef<readonly DataTableRow<TRow>[]>
  columnIds: ComputedRef<readonly string[]>
  displayIndexOf: (rowId: string) => number | undefined
}

/** Whether both cells hold the same. The raw text alone can hide an old error. */
function sameCell(a: CellState<string> | undefined, b: CellState<string>) {
  return (
    (a?.raw ?? "") === b.raw &&
    (a?.status ?? "empty") === b.status &&
    (a?.value ?? null) === (b.value ?? null) &&
    a?.error === b.error
  )
}

/** The selected rectangle, and what one can do with it. */
export function useGridSelection<TRow extends GridRow>({
  grid,
  rows,
  columnIds,
  displayIndexOf,
}: GridDisplay<TRow>) {
  const selectionBounds = computed<SelectionBounds | null>(last => {
    const active = grid.focusedCell
    if (!active) return null
    const anchor = grid.selectionAnchor ?? active
    const fromRow = displayIndexOf(anchor.rowId)
    const toRow = displayIndexOf(active.rowId)
    const fromColumn = columnIds.value.indexOf(anchor.columnId)
    const toColumn = columnIds.value.indexOf(active.columnId)
    if (fromRow === undefined || toRow === undefined) return null
    if (fromColumn < 0 || toColumn < 0) return null
    const bounds = {
      minRow: Math.min(fromRow, toRow),
      maxRow: Math.max(fromRow, toRow),
      minColIndex: Math.min(fromColumn, toColumn),
      maxColIndex: Math.max(fromColumn, toColumn),
    }
    return last && sameBounds(last, bounds) ? last : bounds
  })

  // A cell that is filtered out or hidden cannot stay active: Enter would edit
  // a cell nobody sees.
  watch(
    () => {
      const active = grid.focusedCell
      return (
        !!active &&
        (displayIndexOf(active.rowId) === undefined ||
          !columnIds.value.includes(active.columnId))
      )
    },
    isGone => {
      if (isGone) grid.deselect()
    },
    { flush: "post" },
  )

  function selectRange(bounds: SelectionBounds) {
    const first = rows.value[bounds.minRow]
    const last = rows.value[bounds.maxRow]
    const firstColumn = columnIds.value[bounds.minColIndex]
    const lastColumn = columnIds.value[bounds.maxColIndex]
    if (!first || !last || !firstColumn || !lastColumn) return
    grid.selectCell({ rowId: first.id, columnId: firstColumn })
    grid.extendSelectionTo({ rowId: last.id, columnId: lastColumn })
  }

  function toggleRange(bounds: SelectionBounds) {
    if (sameBounds(selectionBounds.value, bounds)) grid.deselect()
    else selectRange(bounds)
  }

  function selectColumn(columnId: string) {
    const index = columnIds.value.indexOf(columnId)
    if (index < 0 || !rows.value.length) return
    toggleRange({
      minRow: 0,
      maxRow: rows.value.length - 1,
      minColIndex: index,
      maxColIndex: index,
    })
  }

  function selectRow(rowId: string) {
    const index = displayIndexOf(rowId)
    if (index === undefined || !columnIds.value.length) return
    toggleRange({
      minRow: index,
      maxRow: index,
      minColIndex: 0,
      maxColIndex: columnIds.value.length - 1,
    })
  }

  const selectedRowIds = (bounds = selectionBounds.value) => {
    if (!bounds) return []
    return rows.value.slice(bounds.minRow, bounds.maxRow + 1).map(row => row.id)
  }

  function fillSelectionWith(
    next: CellState<string>,
    bounds = selectionBounds.value,
  ) {
    if (!bounds) return
    const rowIds = new Set(selectedRowIds(bounds))
    const columns = columnIds.value.slice(
      bounds.minColIndex,
      bounds.maxColIndex + 1,
    )
    grid.updateRows(all =>
      all.map(row => {
        if (!rowIds.has(row.id)) return row
        const changed = columns.filter(
          id => !sameCell(row[id] as CellState<string> | undefined, next),
        )
        if (!changed.length) return row
        return {
          ...row,
          ...Object.fromEntries(changed.map(id => [id, { ...next }])),
        }
      }),
    )
  }

  function insertRows(position: "above" | "below") {
    const ids = selectedRowIds()
    const anchor = position === "above" ? ids[0] : ids.at(-1)
    if (anchor) grid.insertRows(anchor, position, ids.length)
  }

  return {
    selectionBounds,
    hasSelection: computed(() => selectionBounds.value !== null),
    selectRange,
    selectColumn,
    selectRow,
    fillSelectionWith,
    clearSelection: (bounds?: SelectionBounds) =>
      fillSelectionWith(emptyCell(), bounds),
    deleteSelectedRows: () => grid.removeRows(selectedRowIds()),
    insertRowsAbove: () => insertRows("above"),
    insertRowsBelow: () => insertRows("below"),
  }
}
