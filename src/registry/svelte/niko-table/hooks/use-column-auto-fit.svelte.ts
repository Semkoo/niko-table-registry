import type { ColumnSizingState, RowData } from "@tanstack/svelte-table"
import type { DataTableInstance } from "../types.js"
import { DEFAULT_MAX_COLUMN_SIZE } from "../lib/constants.js"

/**
 * Grows the columns that can be resized by an equal share of the width that is
 * left, so they fill the table: when it mounts, gets wider, or shows other
 * columns. Widths that someone else set always win: from then on it does
 * nothing until the table is mounted again.
 */
export function useColumnAutoFit<TData extends RowData>(
  table: DataTableInstance<TData>,
  scrollContainer: () => HTMLElement | null,
) {
  // From the observer only, and not on mount: its first call comes after
  // widths saved in this browser are read, so those are not overwritten.
  let available = $state(0)
  $effect(() => {
    const box = scrollContainer()
    if (!box) return
    const observer = new ResizeObserver(() => (available = box.clientWidth))
    observer.observe(box)
    return () => observer.disconnect()
  })

  let fitted: ColumnSizingState = {}
  let isDone = false
  $effect(() => {
    const sizes = table.atoms.columnSizing?.get() ?? {}
    const columns = table.getVisibleLeafColumns()
    if (isDone || !table.options.enableColumnResizing || available <= 0) return
    // Only of columns the table has: a saved width may outlive its column.
    if (table.getAllLeafColumns().some(({ id }) => sizes[id] !== fitted[id])) {
      isDone = true
      return
    }

    let left =
      available - columns.reduce((sum, column) => sum + column.getSize(), 0)
    // Too wide already: the table scrolls. 1px is only rounding.
    if (left <= 1) return

    // The column with the least room first: what it cannot take is shared by the
    // others.
    const resizable = columns
      .filter(column => column.getCanResize())
      .map(column => {
        const size = column.getSize()
        const most = column.columnDef.maxSize ?? DEFAULT_MAX_COLUMN_SIZE
        return { id: column.id, size, room: Math.max(most - size, 0) }
      })
      .sort((a, b) => a.room - b.room)
    const next: ColumnSizingState = {}
    for (const [i, { id, size, room }] of resizable.entries()) {
      // Of what is left by now, so rounding never makes the table too wide.
      const share = Math.min(Math.round(left / (resizable.length - i)), room)
      next[id] = size + share
      left -= share
    }
    if (resizable.every(({ id }) => next[id] === sizes[id])) return
    fitted = { ...sizes, ...next }
    table.setColumnSizing(fitted)
  })
}
