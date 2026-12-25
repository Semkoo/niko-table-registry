import { computed, type ComputedRef, type CSSProperties, type Ref } from "vue"
import type { RowData } from "@tanstack/vue-table"
import type { DataTableInstance } from "../types"
import { resolveColumnWidth, resolveFlexColumnIds } from "./flex-columns"
import { getCommonPinningStyles } from "./styles"
import { useHeaderMinWidths } from "./use-header-min-widths"

export interface ColumnBox {
  /** `undefined`: as wide as its content, or what is left. */
  width: string | undefined
  isPinned: boolean
  /** Takes the width the others leave. Only while columns can be resized. */
  isFlex: boolean
  headerStyle: CSSProperties
  cellStyle: CSSProperties
}

export interface ColumnLayout {
  /** Whether columns can be resized, which fixes the table's layout. */
  isResizable: boolean
  /** By id, for the columns shown. */
  columns: ReadonlyMap<string, ColumnBox>
  tableStyle: CSSProperties | undefined
}

/**
 * Where each column goes and how wide it is, worked out once for the table: the
 * header, every body and the skeleton look their column up here. It does not
 * read the drag of a column's edge, so nothing redraws until the drag ends.
 */
export function useColumnLayout<TData extends RowData>(
  table: DataTableInstance<TData>,
  scrollContainer: Ref<HTMLElement | null>,
): ComputedRef<ColumnLayout> {
  const headerMinWidths = useHeaderMinWidths(table, scrollContainer)

  return computed(() => {
    const isResizable = table.options.enableColumnResizing ?? false
    const columnSizing = table.atoms.columnSizing?.get() ?? {}
    const flexColumnIds = resolveFlexColumnIds(table)
    const columns = new Map<string, ColumnBox>()
    let total = 0

    for (const column of table.getVisibleLeafColumns()) {
      const isFlex = flexColumnIds.has(column.id)
      const size = resolveColumnWidth(column, {
        resizing: isResizable,
        isFlex,
        columnSizing,
        headerMinWidths: headerMinWidths.value,
      })
      total += typeof size === "number" ? size : column.getSize()
      const width = typeof size === "number" ? `${size}px` : size
      columns.set(column.id, {
        width,
        isPinned: !!column.getIsPinned(),
        isFlex,
        headerStyle: { width, ...getCommonPinningStyles(column, true) },
        cellStyle: { width, ...getCommonPinningStyles(column) },
      })
    }

    return {
      isResizable,
      columns,
      // `min-width` so `w-full` cannot squeeze the columns: the pinned ones
      // stand at the sum of these widths.
      tableStyle: isResizable
        ? {
            tableLayout: "fixed",
            width: flexColumnIds.size ? "100%" : `${total}px`,
            minWidth: `${total}px`,
          }
        : undefined,
    }
  })
}
