<script lang="ts">
  /**
   * Copy, cut and paste, also from and to Excel and Google Sheets. Put it inside
   * `DataGrid`. It draws nothing itself; the copied cells get an outline.
   */
  import { useDataTableFlash } from "../../hooks/use-data-table.svelte.js"
  import { parseTsv, serializeSelection } from "../lib/grid-clipboard.js"
  import {
    provideGridFeature,
    useDataGridContext,
  } from "../hooks/use-data-grid-context.js"
  import type { ResolveCell } from "../hooks/use-grid-cell.js"
  import {
    applyRowPatches,
    type CellState,
    type CopiedRange,
    type SelectionBounds,
  } from "../types/grid-cell.js"

  let {
    resolveCell,
  }: {
    /** Turns pasted text into a cell. Without it one can copy but not paste. */
    resolveCell?: ResolveCell
  } = $props()

  const context = useDataGridContext()
  const { grid } = context
  const { flashCells } = useDataTableFlash()

  let copiedRange = $state.raw<CopiedRange | null>(null)
  const clearCopiedRange = () => {
    copiedRange = null
  }

  const toText = (bounds: SelectionBounds) =>
    serializeSelection(
      index => context.rows[index]?.original,
      context.columnIds,
      bounds,
    )

  /** By id, so the outline stays on its cells when the table sorts. */
  function markCopied(bounds: SelectionBounds) {
    const rowIds = context.rows
      .slice(bounds.minRow, bounds.maxRow + 1)
      .map(row => row.id)
    const columns = context.columnIds.slice(
      bounds.minColIndex,
      bounds.maxColIndex + 1,
    )
    copiedRange = {
      rowIds: new Set(rowIds),
      firstRowId: rowIds[0] ?? "",
      lastRowId: rowIds.at(-1) ?? "",
      columnIds: new Set(columns),
      firstColumnId: columns[0] ?? "",
      lastColumnId: columns.at(-1) ?? "",
    }
  }

  function paste(text: string) {
    if (!resolveCell || !text) return
    const matrix = parseTsv(text)
    const height = matrix.length
    const width = Math.max(...matrix.map(cells => cells.length))

    const active = grid.focusedCell
    const bounds = context.selectionBounds ?? {
      minRow: (active && context.displayIndexOf(active.rowId)) ?? 0,
      minColIndex: active ? context.columnIds.indexOf(active.columnId) : 0,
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
    const shown = context.rows.map(row => row.id)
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
        const columnId = context.columnIds[bounds.minColIndex + c]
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
      !!context.root?.contains(active) &&
      // Such as a search box in the toolbar.
      !active?.matches("input, textarea, select, [contenteditable=true]")
    )
  }

  /** What it wrote, or nothing. */
  function write(event: ClipboardEvent) {
    const bounds = context.selectionBounds
    if (!bounds || !isOurs()) return undefined
    event.clipboardData?.setData("text/plain", toText(bounds))
    event.preventDefault()
    return bounds
  }

  function handleCopy(event: ClipboardEvent) {
    const bounds = write(event)
    if (bounds) markCopied(bounds)
  }
  function handleCut(event: ClipboardEvent) {
    if (!write(event)) return
    context.clearSelection()
    clearCopiedRange()
  }
  function handlePaste(event: ClipboardEvent) {
    const text = event.clipboardData?.getData("text/plain")
    if (!text || !resolveCell || !isOurs()) return
    event.preventDefault()
    paste(text)
  }

  // ---- The menu ----
  /** The bounds it wrote: the selection may change while the browser asks. */
  async function writeFromMenu() {
    const bounds = context.selectionBounds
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
    get copiedRange() {
      return copiedRange
    },
    clearCopiedRange,
    get canPaste() {
      return !!resolveCell
    },
    async copySelection() {
      const bounds = await writeFromMenu()
      if (bounds) markCopied(bounds)
    },
    async cutSelection() {
      const bounds = await writeFromMenu()
      if (!bounds) return
      context.clearSelection(bounds)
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

<svelte:window oncopy={handleCopy} oncut={handleCut} onpaste={handlePaste} />
