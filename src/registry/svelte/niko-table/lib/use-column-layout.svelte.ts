import type { RowData } from "@tanstack/svelte-table"
import type { DataTableInstance } from "../types.js"
import { resolveColumnWidth, resolveFlexColumnIds } from "./flex-columns.js"
import { getCommonPinningStyles, toStyle } from "./styles.js"
import { useHeaderMinWidths } from "./use-header-min-widths.svelte.js"

export interface ColumnBox {
  /** `undefined`: as wide as its content, or what is left. */
  width: string | undefined
  isPinned: boolean
  /** Takes the width the others leave. Only while columns can be resized. */
  isFlex: boolean
  /** For the `style` attribute. */
  headerStyle: string | undefined
  cellStyle: string | undefined
}

export interface ColumnLayout {
  /** Whether columns can be resized, which fixes the table's layout. */
  readonly isResizable: boolean
  /** By id, for the columns shown. */
  readonly columns: ReadonlyMap<string, ColumnBox>
  /** For the `<table>`. */
  readonly tableStyle: string | undefined
}

/**
 * Where each column goes and how wide it is, worked out once for the table: the
 * header, every body and the skeleton look their column up here. It does not
 * read the drag of a column's edge, so nothing redraws until the drag ends.
 */
export function useColumnLayout<TData extends RowData>(
  table: DataTableInstance<TData>,
  scrollContainer: () => HTMLElement | null,
): ColumnLayout {
  const headerMinWidths = useHeaderMinWidths(table, scrollContainer)

  const layout = $derived.by((): ColumnLayout => {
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
        headerMinWidths: headerMinWidths.current,
      })
      total += typeof size === "number" ? size : column.getSize()
      const width = typeof size === "number" ? `${size}px` : size
      columns.set(column.id, {
        width,
        isPinned: !!column.getIsPinned(),
        isFlex,
        headerStyle: toStyle({
          width,
          ...getCommonPinningStyles(column, true),
        }),
        cellStyle: toStyle({ width, ...getCommonPinningStyles(column) }),
      })
    }

    return {
      isResizable,
      columns,
      // `min-width` so `w-full` cannot squeeze the columns: the pinned ones
      // stand at the sum of these widths.
      tableStyle: isResizable
        ? toStyle({
            "table-layout": "fixed",
            width: flexColumnIds.size ? "100%" : `${total}px`,
            "min-width": `${total}px`,
          })
        : undefined,
    }
  })

  return {
    get isResizable() {
      return layout.isResizable
    },
    get columns() {
      return layout.columns
    },
    get tableStyle() {
      return layout.tableStyle
    },
  }
}
