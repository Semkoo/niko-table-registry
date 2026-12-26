import type { RowData } from "@tanstack/svelte-table"
import type { DataTableInstance } from "../types.js"
import {
  resolveColumnWidth,
  resolveFlexColumnIds,
} from "../lib/flex-columns.js"
import { getCommonPinningStyles, toStyle } from "../lib/styles.js"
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
  /** Whether the widths stay as they are when other rows are drawn. */
  readonly isFixed: boolean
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
): { layout: ColumnLayout; fixColumns: () => void } {
  const headerMinWidths = useHeaderMinWidths(table, scrollContainer)

  // Other columns, or another one pinned: measure again. Not for their order.
  const shown = $derived(
    table
      .getVisibleLeafColumns()
      .map(column => `${column.id}:${column.getIsPinned?.()}`)
      .sort()
      .join(),
  )
  let measured = $state.raw<{
    shown: string
    widths: ReadonlyMap<string, number>
  }>()

  /**
   * Keeps the columns as wide as they are now. A body that draws only the rows
   * in view calls it: the widths would follow each row that scrolls by.
   */
  function fixColumns() {
    const element = scrollContainer()?.querySelector<HTMLElement>(
      '[data-slot="table"]',
    )
    if (!element) return
    const columns = table.getVisibleLeafColumns()
    // The width the columns ask for, or a narrow box would squeeze them.
    element.style.minWidth = `${sum(columns.map(column => column.getSize()))}px`
    // By id: a pinned column's header is not at the place the column has.
    const headers = new Map(
      [
        ...element.querySelectorAll<HTMLElement>(
          "thead tr:last-child [data-col-id]",
        ),
      ].map(header => [header.dataset.colId, header]),
    )
    const widths = new Map(
      columns.map(column => [
        column.id,
        column.getIsPinned?.()
          ? column.getSize()
          : Math.max(
              headers.get(column.id)?.getBoundingClientRect().width ?? 0,
              column.columnDef.size ?? 0,
            ),
      ]),
    )
    // They add up to the table. What is left over, the browser would share out
    // over the pinned columns too, which stand at the sum of their sizes.
    const free = columns.filter(column => !column.getIsPinned?.())
    const freeWidth = sum(free.map(({ id }) => widths.get(id) ?? 0))
    const available =
      element.getBoundingClientRect().width -
      (sum([...widths.values()]) - freeWidth)
    if (freeWidth > 0 && available > 0) {
      for (const { id } of free) {
        widths.set(id, ((widths.get(id) ?? 0) * available) / freeWidth)
      }
    }
    measured = {
      shown,
      // No header, so nothing was measured: leave them to the browser.
      widths: headers.size && available > 0 ? widths : new Map(),
    }
  }

  const layout = $derived.by((): ColumnLayout => {
    const isResizable = table.options.enableColumnResizing ?? false
    const columnSizing = table.atoms.columnSizing?.get() ?? {}
    const flexColumnIds = resolveFlexColumnIds(table)
    const fixed =
      !isResizable && measured?.shown === shown ? measured.widths : undefined
    const columns = new Map<string, ColumnBox>()
    let total = 0

    for (const column of table.getVisibleLeafColumns()) {
      const isFlex = flexColumnIds.has(column.id)
      const size =
        fixed?.get(column.id) ??
        resolveColumnWidth(column, {
          resizing: isResizable,
          isFlex,
          columnSizing,
          headerMinWidths: headerMinWidths.current,
        })
      total += isResizable && typeof size === "number" ? size : column.getSize()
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
      isFixed: isResizable || !!fixed,
      columns,
      // `min-width` so `w-full` cannot squeeze the columns: the pinned ones
      // stand at the sum of these widths.
      tableStyle: isResizable
        ? toStyle({
            "table-layout": "fixed",
            width: flexColumnIds.size ? "100%" : `${total}px`,
            "min-width": `${total}px`,
          })
        : fixed?.size
          ? toStyle({ "table-layout": "fixed", "min-width": `${total}px` })
          : undefined,
    }
  })

  return {
    layout: {
      get isResizable() {
        return layout.isResizable
      },
      get isFixed() {
        return layout.isFixed
      },
      get columns() {
        return layout.columns
      },
      get tableStyle() {
        return layout.tableStyle
      },
    },
    fixColumns,
  }
}

const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0)
