<script setup lang="ts">
/**
 * Copy, cut and paste, also from and to Excel and Google Sheets. Put it inside
 * `DataGrid`. It draws nothing itself; the copied cells get an outline.
 */
import { computed, shallowRef } from "vue"
import { useEventListener } from "@vueuse/core"
import { useDataTableFlash } from "../../lib/use-data-table"
import { parseTsv, serializeSelection } from "../lib/grid-clipboard"
import {
  provideGridFeature,
  useDataGridContext,
} from "../lib/use-data-grid-context"
import type { ResolveCell } from "../lib/use-grid-cell"
import {
  applyRowPatches,
  type CellState,
  type CopiedRange,
  type SelectionBounds,
} from "../types/grid-cell"

const props = defineProps<{
  /** Turns pasted text into a cell. Without it one can copy but not paste. */
  resolveCell?: ResolveCell
}>()

const {
  grid,
  rows,
  columnIds,
  displayIndexOf,
  selectionBounds,
  clearSelection,
  root,
} = useDataGridContext()
const { flashCells } = useDataTableFlash()

const copiedRange = shallowRef<CopiedRange | null>(null)
const clearCopiedRange = () => {
  copiedRange.value = null
}

const toText = (bounds: SelectionBounds) =>
  serializeSelection(
    index => rows.value[index]?.original,
    columnIds.value,
    bounds,
  )

/** By id, so the outline stays on its cells when the table sorts. */
function markCopied(bounds: SelectionBounds) {
  const rowIds = rows.value
    .slice(bounds.minRow, bounds.maxRow + 1)
    .map(row => row.id)
  const columns = columnIds.value.slice(
    bounds.minColIndex,
    bounds.maxColIndex + 1,
  )
  copiedRange.value = {
    rowIds: new Set(rowIds),
    firstRowId: rowIds[0] ?? "",
    lastRowId: rowIds.at(-1) ?? "",
    columnIds: new Set(columns),
    firstColumnId: columns[0] ?? "",
    lastColumnId: columns.at(-1) ?? "",
  }
}

function paste(text: string) {
  const { resolveCell } = props
  if (!resolveCell || !text) return
  const matrix = parseTsv(text)
  const height = matrix.length
  const width = Math.max(...matrix.map(cells => cells.length))

  const active = grid.focusedCell
  const bounds = selectionBounds.value ?? {
    minRow: (active && displayIndexOf(active.rowId)) ?? 0,
    minColIndex: active ? columnIds.value.indexOf(active.columnId) : 0,
    maxRow: 0,
    maxColIndex: 0,
  }
  const selectedRows = bounds.maxRow - bounds.minRow + 1
  const selectedColumns = bounds.maxColIndex - bounds.minColIndex + 1
  // A selection that is a whole number of times the copied block: repeat the
  // block until the selection is full.
  const repeats =
    (selectedRows > height || selectedColumns > width) &&
    selectedRows % height === 0 &&
    selectedColumns % width === 0
  const pastedRows = repeats ? selectedRows : height
  const pastedColumns = repeats ? selectedColumns : width

  // Rows for what goes past the last one. It is an undo step of its own.
  const shown = rows.value.map(row => row.id)
  const missing = bounds.minRow + pastedRows - shown.length
  const rowIds =
    missing > 0
      ? [...shown, ...grid.addRows(missing).map(row => row.id)]
      : shown

  const patches = new Map<string, Record<string, CellState<string>>>()
  const flashed: { rowId: string; columnId: string }[] = []
  for (let r = 0; r < pastedRows; r++) {
    const rowId = rowIds[bounds.minRow + r]
    if (!rowId) continue
    const patch: Record<string, CellState<string>> = {}
    for (let c = 0; c < pastedColumns; c++) {
      const columnId = columnIds.value[bounds.minColIndex + c]
      if (!columnId) continue
      const raw = matrix[r % height]?.[c % width] ?? ""
      patch[columnId] = resolveCell(columnId, raw)
      flashed.push({ rowId, columnId })
    }
    patches.set(rowId, patch)
  }
  grid.updateRows(all => applyRowPatches(all, patches))
  clearCopiedRange()
  flashCells(flashed, { scrollIntoView: false })
}

// ---- Ctrl/Cmd+C, X and V ----
/** The listeners are on the page: leave copies in other fields alone. */
function isOurs() {
  const active = document.activeElement
  return (
    !grid.editingCell &&
    !!root.value?.contains(active) &&
    // Such as a search box in the toolbar.
    !active?.matches("input, textarea, select, [contenteditable=true]")
  )
}

/** What it wrote, or nothing. */
function write(event: ClipboardEvent) {
  const bounds = selectionBounds.value
  if (!bounds || !isOurs()) return undefined
  event.clipboardData?.setData("text/plain", toText(bounds))
  event.preventDefault()
  return bounds
}

useEventListener("copy", event => {
  const bounds = write(event)
  if (bounds) markCopied(bounds)
})
useEventListener("cut", event => {
  if (!write(event)) return
  clearSelection()
  clearCopiedRange()
})
useEventListener("paste", event => {
  const text = event.clipboardData?.getData("text/plain")
  if (!text || !props.resolveCell || !isOurs()) return
  event.preventDefault()
  paste(text)
})

// ---- The menu ----
/** The bounds it wrote: the selection may change while the browser asks. */
async function writeFromMenu() {
  const bounds = selectionBounds.value
  if (!bounds) return undefined
  try {
    await navigator.clipboard.writeText(toText(bounds))
    return bounds
  } catch {
    // Not allowed. A cut must not empty the cells then.
    return undefined
  }
}

provideGridFeature("clipboard", {
  copiedRange,
  clearCopiedRange,
  canPaste: computed(() => !!props.resolveCell),
  async copySelection() {
    const bounds = await writeFromMenu()
    if (bounds) markCopied(bounds)
  },
  async cutSelection() {
    const bounds = await writeFromMenu()
    if (!bounds) return
    clearSelection(bounds)
    clearCopiedRange()
  },
  async pasteFromClipboard() {
    try {
      paste(await navigator.clipboard.readText())
    } catch {
      // Not allowed. Ctrl/Cmd+V still works.
    }
  },
})
</script>

<template>
  <!-- Not an empty template: the server and the browser disagree on one. -->
  <template v-if="false" />
</template>
