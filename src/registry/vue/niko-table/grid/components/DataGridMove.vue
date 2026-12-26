<script setup lang="ts">
/**
 * Drag the border of the selection to move the cells. Hold Ctrl/Cmd to copy
 * them instead. Put it inside `DataGrid`; it draws nothing itself.
 */
import { shallowRef } from "vue"
import { useDataTableFlash } from "../../lib/use-data-table"
import {
  provideGridFeature,
  useDataGridContext,
} from "../lib/use-data-grid-context"
import { cellAtPoint, useGridDrag } from "../lib/use-grid-drag"
import {
  applyRowPatches,
  emptyCell,
  sameBounds,
  type CellState,
  type SelectionBounds,
} from "../types/grid-cell"

const { grid, rows, columnIds, displayIndexOf, selectionBounds, selectRange } =
  useDataGridContext()
const { flashCells } = useDataTableFlash()
const startDrag = useGridDrag()

const moveBounds = shallowRef<SelectionBounds | null>(null)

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
        const source = rows.value[r]
        const sourceId = columnIds.value[c]
        if (!source || !sourceId) continue
        if (!isWrite) {
          put(source.id, sourceId, emptyCell())
          continue
        }
        const target = rows.value[r + byRows]
        const targetId = columnIds.value[c + byColumns]
        if (!target || !targetId) continue
        const cell = source.original[sourceId] as CellState<string> | undefined
        put(target.id, targetId, { ...(cell ?? emptyCell()) })
        if (cell && cell.status !== "empty") {
          flashed.push({ rowId: target.id, columnId: targetId })
        }
      }
    }
  }
  grid.updateRows(all => applyRowPatches(all, patches))
  selectRange(to)
  flashCells(flashed, { scrollIntoView: false })
}

provideGridFeature("move", {
  moveBounds,
  startMove(event, grabbed) {
    const from = selectionBounds.value
    const grabbedRow = displayIndexOf(grabbed.rowId)
    const grabbedColumn = columnIds.value.indexOf(grabbed.columnId)
    if (event.button !== 0 || !from || grabbedRow === undefined) return
    event.preventDefault()
    event.stopPropagation()
    moveBounds.value = from
    startDrag({
      step(pointer) {
        const over = cellAtPoint(pointer)
        if (!over) return
        const row = displayIndexOf(over.rowId)
        const column = columnIds.value.indexOf(over.columnId)
        if (row === undefined || column < 0) return
        // The grabbed cell follows the pointer; the block stays in the grid.
        const byRows = clamp(
          row - grabbedRow,
          -from.minRow,
          rows.value.length - 1 - from.maxRow,
        )
        const byColumns = clamp(
          column - grabbedColumn,
          -from.minColIndex,
          columnIds.value.length - 1 - from.maxColIndex,
        )
        const next = {
          minRow: from.minRow + byRows,
          maxRow: from.maxRow + byRows,
          minColIndex: from.minColIndex + byColumns,
          maxColIndex: from.maxColIndex + byColumns,
        }
        if (!sameBounds(moveBounds.value, next)) moveBounds.value = next
      },
      end({ ctrlKey, metaKey }) {
        if (moveBounds.value) move(from, moveBounds.value, ctrlKey || metaKey)
        moveBounds.value = null
      },
    })
  },
})
</script>

<template>
  <!-- Not an empty template: the server and the browser disagree on one. -->
  <template v-if="false" />
</template>
