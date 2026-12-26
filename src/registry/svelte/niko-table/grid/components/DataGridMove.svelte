<script lang="ts">
  /**
   * Drag the border of the selection to move the cells. Hold Ctrl/Cmd to copy
   * them instead. Put it inside `DataGrid`; it draws nothing itself.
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
    sameBounds,
    type CellState,
    type SelectionBounds,
  } from "../types/grid-cell.js"

  const context = useDataGridContext()
  const { grid } = context
  const { flashCells } = useDataTableFlash()
  const startDrag = useGridDrag()

  let moveBounds = $state.raw<SelectionBounds | null>(null)

  const clamp = (value: number, min: number, max: number) =>
    Math.max(min, Math.min(max, value))

  function move(from: SelectionBounds, to: SelectionBounds, isCopy: boolean) {
    if (sameBounds(from, to)) return
    const byRows = to.minRow - from.minRow
    const byColumns = to.minColIndex - from.minColIndex
    const patches = new Map<string, Record<string, CellState<string>>>()
    const flashed: { rowId: string; columnId: string }[] = []
    const put = (rowId: string, columnId: string, cell: CellState<string>) => {
      const patch = patches.get(rowId) ?? {}
      patch[columnId] = cell
      patches.set(rowId, patch)
    }
    // First empty where the cells were, then write where they go: the two can
    // overlap. An empty cell overwrites too, the whole block moves.
    for (const isWrite of isCopy ? [true] : [false, true]) {
      for (let r = from.minRow; r <= from.maxRow; r++) {
        for (let c = from.minColIndex; c <= from.maxColIndex; c++) {
          const source = context.rows[r]
          const sourceId = context.columnIds[c]
          if (!source || !sourceId) continue
          if (!isWrite) {
            put(source.id, sourceId, emptyCell())
            continue
          }
          const target = context.rows[r + byRows]
          const targetId = context.columnIds[c + byColumns]
          if (!target || !targetId) continue
          const cell = source.original[sourceId] as
            CellState<string> | undefined
          put(target.id, targetId, { ...(cell ?? emptyCell()) })
          if (cell && cell.status !== "empty") {
            flashed.push({ rowId: target.id, columnId: targetId })
          }
        }
      }
    }
    grid.updateRows(all => applyRowPatches(all, patches))
    context.selectRange(to)
    flashCells(flashed, { scrollIntoView: false })
  }

  provideGridFeature("move", {
    get moveBounds() {
      return moveBounds
    },
    startMove(event, grabbed) {
      const from = context.selectionBounds
      const grabbedRow = context.displayIndexOf(grabbed.rowId)
      const grabbedColumn = context.columnIds.indexOf(grabbed.columnId)
      if (event.button !== 0 || !from || grabbedRow === undefined) return
      event.preventDefault()
      event.stopPropagation()
      moveBounds = from
      startDrag({
        step(pointer) {
          const over = cellAtPoint(pointer)
          if (!over) return
          const row = context.displayIndexOf(over.rowId)
          const column = context.columnIds.indexOf(over.columnId)
          if (row === undefined || column < 0) return
          // The grabbed cell follows the pointer; the block stays in the grid.
          const byRows = clamp(
            row - grabbedRow,
            -from.minRow,
            context.rows.length - 1 - from.maxRow,
          )
          const byColumns = clamp(
            column - grabbedColumn,
            -from.minColIndex,
            context.columnIds.length - 1 - from.maxColIndex,
          )
          const next = {
            minRow: from.minRow + byRows,
            maxRow: from.maxRow + byRows,
            minColIndex: from.minColIndex + byColumns,
            maxColIndex: from.maxColIndex + byColumns,
          }
          if (!sameBounds(moveBounds, next)) moveBounds = next
        },
        end({ ctrlKey, metaKey }) {
          if (moveBounds) move(from, moveBounds, ctrlKey || metaKey)
          moveBounds = null
        },
      })
    },
  })
</script>
