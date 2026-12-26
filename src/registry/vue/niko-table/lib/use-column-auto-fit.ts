import { shallowRef, watch, type Ref } from "vue"
import { useResizeObserver } from "@vueuse/core"
import type { ColumnSizingState, RowData } from "@tanstack/vue-table"
import type { DataTableInstance } from "../types"
import { DEFAULT_MAX_COLUMN_SIZE, DEFAULT_MIN_COLUMN_SIZE } from "./constants"

/**
 * Grows the columns that can be resized by an equal share of the width that is
 * left, so they fill the table: when it mounts, gets wider, or shows other
 * columns. Widths that someone else set always win: from then on it does
 * nothing until the table is mounted again.
 */
export function useColumnAutoFit<TData extends RowData>(
  table: DataTableInstance<TData>,
  scrollContainer: Ref<HTMLElement | null>,
) {
  const sizing = () => table.atoms.columnSizing?.get() ?? {}

  // From the observer only, and not on mount: its first call comes after
  // widths saved in this browser are read, so those are not overwritten.
  const width = shallowRef(0)
  useResizeObserver(scrollContainer, () => {
    width.value = scrollContainer.value?.clientWidth ?? 0
  })

  let fitted: ColumnSizingState = {}
  let isDone = false
  watch(
    () =>
      [
        width.value,
        sizing(),
        table.getVisibleLeafColumns(),
        table.options.enableColumnResizing,
      ] as const,
    ([available, sizes, columns, isEnabled]) => {
      if (isDone || !isEnabled || available <= 0) return
      const ids = Object.keys(sizes)
      if (
        ids.length !== Object.keys(fitted).length ||
        ids.some(id => sizes[id] !== fitted[id])
      ) {
        isDone = true
        return
      }

      const resizable = columns.filter(column => column.getCanResize())
      const total = columns.reduce((sum, column) => sum + column.getSize(), 0)
      const left = available - total
      // Too wide already: the table scrolls. 1px is only rounding.
      if (!resizable.length || left <= 1) return

      const next = { ...sizes }
      for (const column of resizable) {
        const { minSize, maxSize } = column.columnDef
        next[column.id] = Math.round(
          Math.min(
            Math.max(
              column.getSize() + left / resizable.length,
              minSize ?? DEFAULT_MIN_COLUMN_SIZE,
            ),
            maxSize ?? DEFAULT_MAX_COLUMN_SIZE,
          ),
        )
      }
      if (resizable.every(({ id }) => next[id] === sizes[id])) return
      fitted = next
      table.setColumnSizing(next)
    },
    { flush: "post" },
  )
}
