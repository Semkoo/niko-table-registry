import type { ColumnSizingState, RowData } from "@tanstack/svelte-table"
import type { DataTableInstance } from "../types.js"
import {
  DEFAULT_MAX_COLUMN_SIZE,
  DEFAULT_MIN_COLUMN_SIZE,
} from "./constants.js"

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
    const ids = Object.keys(sizes)
    if (
      ids.length !== Object.keys(fitted).length ||
      ids.some(id => sizes[id] !== fitted[id])
    ) {
      isDone = true
      return
    }

    const resizable = columns.filter(column => column.getCanResize())
    let left =
      available - columns.reduce((sum, column) => sum + column.getSize(), 0)
    // Too wide already: the table scrolls. 1px is only rounding.
    if (left <= 1) return

    const next: ColumnSizingState = {}
    for (const column of resizable) next[column.id] = column.getSize()
    // Again while a column that stops at its most leaves some for the others.
    for (let before = Infinity; left > 1 && left < before;) {
      before = left
      for (const [i, { id, columnDef }] of resizable.entries()) {
        const { minSize, maxSize } = columnDef
        const old = next[id]!
        // Of what is left by now, so rounding never makes the table too wide.
        next[id] = Math.min(
          Math.max(
            old + Math.round(left / (resizable.length - i)),
            minSize ?? DEFAULT_MIN_COLUMN_SIZE,
          ),
          maxSize ?? DEFAULT_MAX_COLUMN_SIZE,
        )
        left -= next[id] - old
      }
    }
    if (resizable.every(({ id }) => next[id] === sizes[id])) return
    fitted = { ...sizes, ...next }
    table.setColumnSizing(fitted)
  })
}
