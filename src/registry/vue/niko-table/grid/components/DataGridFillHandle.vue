<script setup lang="ts">
/**
 * The small square in the corner of the selection. Drag it to fill the cells
 * next to it, double-click it to fill down to the last row. Put it inside
 * `DataGrid`; it draws nothing itself.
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
  isCellInBounds,
  sameBounds,
  type CellState,
  type SelectionBounds,
} from "../types/grid-cell"

const { grid, rows, columnIds, displayIndexOf, selectionBounds, selectRange } =
  useDataGridContext()
const { flashCells } = useDataTableFlash()
const startDrag = useGridDrag()

const fillBounds = shallowRef<SelectionBounds | null>(null)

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
    const rowId = rows.value[r]?.id
    const source = rows.value[wrap(r, from.minRow, height)]?.original
    if (!rowId || !source) continue
    const patch: Record<string, CellState<string>> = {}
    for (let c = to.minColIndex; c <= to.maxColIndex; c++) {
      const columnId = columnIds.value[c]
      const sourceId = columnIds.value[wrap(c, from.minColIndex, width)]
      if (!columnId || !sourceId || isCellInBounds(from, r, c)) continue
      patch[columnId] = {
        ...((source[sourceId] as CellState<string> | undefined) ?? emptyCell()),
      }
      flashed.push({ rowId, columnId })
    }
    if (Object.keys(patch).length) patches.set(rowId, patch)
  }
  if (patches.size) {
    grid.updateRows(all => applyRowPatches(all, patches))
    flashCells(flashed, { scrollIntoView: false })
  }
  selectRange(to)
}

provideGridFeature("fill", {
  fillBounds,
  startFill(event) {
    const from = selectionBounds.value
    if (!from) return
    event.preventDefault()
    event.stopPropagation()
    fillBounds.value = from
    startDrag({
      step(pointer) {
        const over = cellAtPoint(pointer)
        if (!over) return
        const row = displayIndexOf(over.rowId)
        const column = columnIds.value.indexOf(over.columnId)
        if (row === undefined || column < 0) return
        const next = reachTo(from, row, column)
        if (!sameBounds(fillBounds.value, next)) fillBounds.value = next
      },
      end() {
        if (fillBounds.value) fill(from, fillBounds.value)
        fillBounds.value = null
      },
    })
  },
  fillDown() {
    const from = selectionBounds.value
    const maxRow = rows.value.length - 1
    if (from && maxRow > from.maxRow) fill(from, { ...from, maxRow })
  },
})
</script>

<template>
  <!-- Not an empty template: the server and the browser disagree on one. -->
  <template v-if="false" />
</template>
