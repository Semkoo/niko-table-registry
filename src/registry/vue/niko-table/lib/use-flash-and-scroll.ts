import { onScopeDispose, shallowReactive, shallowRef } from "vue"
import type { ShallowReactive, ShallowRef } from "vue"
import type { RowData } from "@tanstack/vue-table"
import type { DataTableInstance } from "../types"

export type ScrollRowIntoView = (
  /** Place among the rows shown, after sorting and filtering. */
  index: number,
  options?: { align?: "auto" | "start" | "center" | "end" },
) => void

export interface FlashOptions {
  /** How long the highlight lasts, in ms. Default 1400. */
  durationMs?: number
  /** Bring the first one into view first. Default true. */
  scrollIntoView?: boolean
}
/** A cell, or with no `columnId` the whole row. */
export interface FlashTarget {
  rowId: string
  columnId?: string
}

export interface FlashAndScroll {
  /** `DataTable`'s scroll box, once it is mounted. */
  scrollContainer: ShallowRef<HTMLElement | null>
  scrollRowIntoView: ScrollRowIntoView
  /**
   * For a body that does not draw every row: how it brings a row into view.
   * `null` when it unmounts.
   */
  registerRowScroller: (scroller: ScrollRowIntoView | null) => void
  /** Highlight rows for a moment, such as the ones a save changed. */
  flashRows: (rowIds: string[], options?: FlashOptions) => void
  /** The same for single cells. */
  flashCells: (
    cells: { rowId: string; columnId: string }[],
    options?: FlashOptions,
  ) => void
  /**
   * What flashes now, by row id: the column ids, or `ROW` for all of it. A row
   * that reads its own entry redraws only when that one changes.
   */
  flashing: ShallowReactive<Map<string, ReadonlyMap<string, symbol>>>
}

export const ROW = ""

/** Scroll to a row of this table, and highlight what just changed. */
export function useFlashAndScroll<TData extends RowData>(
  table: DataTableInstance<TData>,
): FlashAndScroll {
  const scrollContainer = shallowRef<HTMLElement | null>(null)
  let rowScroller: ScrollRowIntoView | null = null

  const scrollRowIntoView: ScrollRowIntoView = (index, options) => {
    if (rowScroller) {
      rowScroller(index, options)
      return
    }
    const { align = "auto" } = options ?? {}
    // In this table's own box: another table on the page has the same indexes.
    scrollContainer.value
      ?.querySelector(`[data-index="${index}"], [data-row-index="${index}"]`)
      ?.scrollIntoView({ block: align === "auto" ? "nearest" : align })
  }

  const flashing: FlashAndScroll["flashing"] = shallowReactive(new Map())
  const timers = new Set<ReturnType<typeof setTimeout>>()
  onScopeDispose(() => timers.forEach(clearTimeout))

  function flash(targets: FlashTarget[], options: FlashOptions = {}) {
    const { durationMs = 1400, scrollIntoView = true } = options
    if (scrollIntoView) {
      const { rows, rowsById } = table.getRowModel()
      const first = targets.find(({ rowId }) => rowsById[rowId])
      const index = rows.findIndex(row => row.id === first?.rowId)
      if (index !== -1) scrollRowIntoView(index, { align: "center" })
    }

    // One timer for all of them: one each froze the page after a big paste. The
    // token lets a newer flash of the same cell keep its full time.
    const token = Symbol("flash")
    for (const { rowId, columnId = ROW } of targets) {
      flashing.set(rowId, new Map(flashing.get(rowId)).set(columnId, token))
    }
    const timer = setTimeout(() => {
      timers.delete(timer)
      for (const { rowId, columnId = ROW } of targets) {
        const cells = new Map(flashing.get(rowId))
        if (cells.get(columnId) !== token) continue
        cells.delete(columnId)
        if (cells.size) flashing.set(rowId, cells)
        else flashing.delete(rowId)
      }
    }, durationMs)
    timers.add(timer)
  }

  return {
    scrollContainer,
    scrollRowIntoView,
    registerRowScroller: scroller => {
      rowScroller = scroller
    },
    // `map` also copies: the caller may reuse its array before the time is up.
    flashRows: (rowIds, options) =>
      flash(
        rowIds.map(rowId => ({ rowId })),
        options,
      ),
    flashCells: (cells, options) =>
      flash(
        cells.map(cell => ({ ...cell })),
        options,
      ),
    flashing,
  }
}
