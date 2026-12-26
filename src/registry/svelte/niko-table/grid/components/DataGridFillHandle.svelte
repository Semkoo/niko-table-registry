<script lang="ts">
  /**
   * The small square in the corner of the selection. Drag it to fill the cells
   * next to it, double-click it to fill down to the last row. Put it inside
   * `DataGrid`; it draws nothing itself.
   */
  import { useDataTableFlash } from "../../hooks/use-data-table.svelte.js"
  import {
    provideGridFeature,
    useDataGridContext,
  } from "../hooks/use-data-grid-context.js"
  import { cellAtPoint, useGridDrag } from "../hooks/use-grid-drag.js"
  import {
    applyRowPatches,
    emptyCell,
    isCellInBounds,
    sameBounds,
    type CellState,
    type SelectionBounds,
  } from "../types/grid-cell.js"

  const context = useDataGridContext()
  const { grid } = context
  const { flashCells } = useDataTableFlash()
  const startDrag = useGridDrag()

  let fillBounds = $state.raw<SelectionBounds | null>(null)

  /** The selection made longer up to a cell, along one axis: the farther one. */
  function reachTo(
    from: SelectionBounds,
    row: number,
    column: number,
  ): SelectionBounds {
    const byRows = Math.max(row - from.maxRow, from.minRow - row, 0)
    const byColumns = Math.max(
      column - from.maxColIndex,
      from.minColIndex - column,
      0,
    )
    if (!byRows && !byColumns) return from
    if (byRows >= byColumns) {
      return row > from.maxRow
        ? { ...from, maxRow: row }
        : { ...from, minRow: row }
    }
    return column > from.maxColIndex
      ? { ...from, maxColIndex: column }
      : { ...from, minColIndex: column }
  }

  /** The place in a block of `size` that repeats from `start`, both ways. */
  const wrap = (index: number, start: number, size: number) =>
    start + ((((index - start) % size) + size) % size)

  function fill(from: SelectionBounds, to: SelectionBounds) {
    const height = from.maxRow - from.minRow + 1
    const width = from.maxColIndex - from.minColIndex + 1
    const patches = new Map<string, Record<string, CellState<string>>>()
    const flashed: { rowId: string; columnId: string }[] = []
    for (let r = to.minRow; r <= to.maxRow; r++) {
      const rowId = context.rows[r]?.id
      const source = context.rows[wrap(r, from.minRow, height)]?.original
      if (!rowId || !source) continue
      const patch: Record<string, CellState<string>> = {}
      for (let c = to.minColIndex; c <= to.maxColIndex; c++) {
        const columnId = context.columnIds[c]
        const sourceId = context.columnIds[wrap(c, from.minColIndex, width)]
        if (!columnId || !sourceId || isCellInBounds(from, r, c)) continue
        patch[columnId] = {
          ...((source[sourceId] as CellState<string> | undefined) ??
            emptyCell()),
        }
        flashed.push({ rowId, columnId })
      }
      if (Object.keys(patch).length) patches.set(rowId, patch)
    }
    if (patches.size) {
      grid.updateRows(all => applyRowPatches(all, patches))
      flashCells(flashed, { scrollIntoView: false })
    }
    context.selectRange(to)
  }

  provideGridFeature("fill", {
    get fillBounds() {
      return fillBounds
    },
    startFill(event) {
      const from = context.selectionBounds
      if (!from) return
      event.preventDefault()
      event.stopPropagation()
      fillBounds = from
      startDrag({
        step(pointer) {
          const over = cellAtPoint(pointer)
          if (!over) return
          const row = context.displayIndexOf(over.rowId)
          const column = context.columnIds.indexOf(over.columnId)
          if (row === undefined || column < 0) return
          const next = reachTo(from, row, column)
          if (!sameBounds(fillBounds, next)) fillBounds = next
        },
        end() {
          if (fillBounds) fill(from, fillBounds)
          fillBounds = null
        },
      })
    },
    fillDown() {
      const from = context.selectionBounds
      const maxRow = context.rows.length - 1
      if (from && maxRow > from.maxRow) fill(from, { ...from, maxRow })
    },
  })
</script>
