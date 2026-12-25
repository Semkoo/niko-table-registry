import { untrack } from "svelte"
import type { DataTableRow } from "../../types.js"
import {
  emptyCell,
  sameBounds,
  type CellState,
  type GridRow,
  type SelectionBounds,
} from "../types/grid-cell.js"
import type { DataGridState } from "./use-data-grid.svelte.js"

/** The rows and columns as shown. The lists are getters. */
export interface GridDisplay<TRow extends GridRow> {
  readonly rows: readonly DataTableRow<TRow>[]
  readonly columnIds: readonly string[]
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
export function useGridSelection<TRow extends GridRow>(
  grid: DataGridState<TRow>,
  display: GridDisplay<TRow>,
) {
  // The same object for the same cells: the pieces that read it stay as they are.
  let last: SelectionBounds | null = null
  const selectionBounds = $derived.by(() => {
    const next = boundsNow()
    if (!sameBounds(last, next)) last = next
    return last
  })
  function boundsNow(): SelectionBounds | null {
    const active = grid.focusedCell
    if (!active) return null
    const anchor = grid.selectionAnchor ?? active
    const fromRow = display.displayIndexOf(anchor.rowId)
    const toRow = display.displayIndexOf(active.rowId)
    const fromColumn = display.columnIds.indexOf(anchor.columnId)
    const toColumn = display.columnIds.indexOf(active.columnId)
    if (fromRow === undefined || toRow === undefined) return null
    if (fromColumn < 0 || toColumn < 0) return null
    return {
      minRow: Math.min(fromRow, toRow),
      maxRow: Math.max(fromRow, toRow),
      minColIndex: Math.min(fromColumn, toColumn),
      maxColIndex: Math.max(fromColumn, toColumn),
    }
  }

  // A cell that is filtered out or hidden cannot stay active: Enter would edit
  // a cell nobody sees.
  const isGone = $derived.by(() => {
    const active = grid.focusedCell
    return (
      !!active &&
      (display.displayIndexOf(active.rowId) === undefined ||
        !display.columnIds.includes(active.columnId))
    )
  })
  $effect(() => {
    if (isGone) untrack(grid.deselect)
  })

  function selectRange(bounds: SelectionBounds) {
    const first = display.rows[bounds.minRow]
    const last = display.rows[bounds.maxRow]
    const firstColumn = display.columnIds[bounds.minColIndex]
    const lastColumn = display.columnIds[bounds.maxColIndex]
    if (!first || !last || !firstColumn || !lastColumn) return
    grid.selectCell({ rowId: first.id, columnId: firstColumn })
    grid.extendSelectionTo({ rowId: last.id, columnId: lastColumn })
  }

  function toggleRange(bounds: SelectionBounds) {
    if (sameBounds(selectionBounds, bounds)) grid.deselect()
    else selectRange(bounds)
  }

  function selectColumn(columnId: string) {
    const index = display.columnIds.indexOf(columnId)
    if (index < 0 || !display.rows.length) return
    toggleRange({
      minRow: 0,
      maxRow: display.rows.length - 1,
      minColIndex: index,
      maxColIndex: index,
    })
  }

  function selectRow(rowId: string) {
    const index = display.displayIndexOf(rowId)
    if (index === undefined || !display.columnIds.length) return
    toggleRange({
      minRow: index,
      maxRow: index,
      minColIndex: 0,
      maxColIndex: display.columnIds.length - 1,
    })
  }

  const selectedRowIds = (bounds = selectionBounds) => {
    if (!bounds) return []
    return display.rows
      .slice(bounds.minRow, bounds.maxRow + 1)
      .map(row => row.id)
  }

  function fillSelectionWith(
    next: CellState<string>,
    bounds = selectionBounds,
  ) {
    if (!bounds) return
    const rowIds = new Set(selectedRowIds(bounds))
    const columns = display.columnIds.slice(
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
    get selectionBounds() {
      return selectionBounds
    },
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
