import {
  computed,
  shallowRef,
  type ComputedRef,
  type CSSProperties,
  type Ref,
} from "vue"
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
  /** Whether the widths stay as they are when other rows are drawn. */
  isFixed: boolean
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
): { layout: ComputedRef<ColumnLayout>; fixColumns: () => void } {
  const headerMinWidths = useHeaderMinWidths(table, scrollContainer)

  // Other columns, or another one pinned: measure again. Not for their order.
  const shown = computed(() =>
    table
      .getVisibleLeafColumns()
      .map(column => `${column.id}:${column.getIsPinned?.()}`)
      .sort()
      .join(),
  )
  const measured = shallowRef<{
    shown: string
    widths: ReadonlyMap<string, number>
  }>()

  /**
   * Keeps the columns as wide as they are now. A body that draws only the rows
   * in view calls it: the widths would follow each row that scrolls by.
   */
  function fixColumns() {
    const element = scrollContainer.value?.querySelector<HTMLElement>(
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
    measured.value = {
      shown: shown.value,
      // No header, so nothing was measured: leave them to the browser.
      widths: headers.size && available > 0 ? widths : new Map(),
    }
  }

  const layout = computed((): ColumnLayout => {
    const isResizable = table.options.enableColumnResizing ?? false
    const columnSizing = table.atoms.columnSizing?.get() ?? {}
    const flexColumnIds = resolveFlexColumnIds(table)
    const fixed =
      !isResizable && measured.value?.shown === shown.value
        ? measured.value.widths
        : undefined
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
          headerMinWidths: headerMinWidths.value,
        })
      total += isResizable && typeof size === "number" ? size : column.getSize()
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
      isFixed: isResizable || !!fixed,
      columns,
      // `min-width` so `w-full` cannot squeeze the columns: the pinned ones
      // stand at the sum of these widths.
      tableStyle: isResizable
        ? {
            tableLayout: "fixed",
            width: flexColumnIds.size ? "100%" : `${total}px`,
            minWidth: `${total}px`,
          }
        : fixed?.size
          ? { tableLayout: "fixed", minWidth: `${total}px` }
          : undefined,
    }
  })

  return { layout, fixColumns }
}

const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0)
