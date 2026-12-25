import type { ShallowRef } from "vue"
import type { CellState, GridRow } from "../types/grid-cell"
import type { GridDisplay } from "./use-grid-selection"

/** For a page of rows when nothing can be measured. */
const FALLBACK_ROW_HEIGHT = 36
const FALLBACK_VIEWPORT_HEIGHT = 400

const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value))

export interface UseGridNavigationOptions<
  TRow extends GridRow,
> extends GridDisplay<TRow> {
  /** A new blank row may not match a filter. */
  isFiltered: () => boolean
  scrollContainer: Readonly<ShallowRef<HTMLElement | null>>
}

export type GridNavigation = ReturnType<typeof useGridNavigation>

/** Moves the active cell, in the order the rows and columns are shown. */
export function useGridNavigation<TRow extends GridRow>({
  grid,
  rows,
  columnIds,
  displayIndexOf,
  isFiltered,
  scrollContainer,
}: UseGridNavigationOptions<TRow>) {
  /** The active cell as places. The first cell when none is active. */
  function activePlace() {
    const active = grid.focusedCell
    if (!active) return { row: 0, column: 0 }
    return {
      row: displayIndexOf(active.rowId) ?? 0,
      column: columnIds.value.indexOf(active.columnId),
    }
  }

  function moveTo(row: number, column: number, extend = false) {
    const target = rows.value[clamp(row, rows.value.length - 1)]
    const columnId = columnIds.value[clamp(column, columnIds.value.length - 1)]
    if (!target || !columnId) return
    const cell = { rowId: target.id, columnId }
    if (extend) grid.extendSelectionTo(cell)
    else grid.selectCell(cell)
  }

  function moveFocus(byRows: number, byColumns: number, extend = false) {
    const { row, column } = activePlace()
    moveTo(row + byRows, column + byColumns, extend)
  }

  function tabNext(reverse: boolean) {
    const { row, column } = activePlace()
    const last = columnIds.value.length - 1
    if (reverse) {
      if (column > 0) moveTo(row, column - 1)
      else if (row > 0) moveTo(row - 1, last)
      return
    }
    if (column < last) {
      moveTo(row, column + 1)
      return
    }
    if (row + 1 < rows.value.length) {
      moveTo(row + 1, 0)
      return
    }
    // Rows are hidden by a filter, a page or a closed group: a new blank row
    // would be hidden too, and take the active cell with it.
    if (isFiltered() || rows.value.length !== grid.rows.length) return
    const [created] = grid.addRows(1)
    const columnId = columnIds.value[0]
    if (created && columnId) grid.selectCell({ rowId: created.id, columnId })
  }

  function selectAll() {
    moveTo(0, 0)
    moveTo(rows.value.length - 1, columnIds.value.length - 1, true)
  }

  function isEmptyAt(row: number, column: number) {
    const columnId = columnIds.value[column]
    const cell = columnId && rows.value[row]?.original[columnId]
    return !(cell as CellState<string> | undefined)?.raw
  }

  /**
   * Ctrl+Arrow: from a filled cell to the last filled one in that direction,
   * from an empty cell to the next filled one, else to the edge.
   */
  function moveToEdge(byRow: number, byColumn: number, extend: boolean) {
    if (!grid.focusedCell) return
    let { row, column } = activePlace()
    const hasNext = () =>
      row + byRow >= 0 &&
      row + byRow < rows.value.length &&
      column + byColumn >= 0 &&
      column + byColumn < columnIds.value.length
    const step = () => {
      row += byRow
      column += byColumn
    }
    if (hasNext()) {
      if (isEmptyAt(row, column) || isEmptyAt(row + byRow, column + byColumn)) {
        step()
        while (hasNext() && isEmptyAt(row, column)) step()
      } else {
        while (hasNext() && !isEmptyAt(row + byRow, column + byColumn)) step()
      }
    }
    moveTo(row, column, extend)
  }

  /** How many rows Page Up and Page Down move. */
  function pageRows() {
    const box = scrollContainer.value
    const row = box?.querySelector("tr[data-row-id]")
    const rowHeight = row?.getBoundingClientRect().height || FALLBACK_ROW_HEIGHT
    const height = box?.clientHeight || FALLBACK_VIEWPORT_HEIGHT
    return Math.max(1, Math.floor(height / rowHeight) - 1)
  }

  return {
    activePlace,
    moveTo,
    moveFocus,
    tabNext,
    selectAll,
    moveToEdge,
    pageRows,
  }
}
