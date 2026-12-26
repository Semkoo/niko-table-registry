import { getContext, type Snippet } from "svelte"
import type { RowData } from "@tanstack/svelte-table"
import type {
  DataTableColumns,
  DataTableInstance,
  DataTableRow,
} from "../types.js"
import type { GroupedRowsSetup } from "./grouped-rows.svelte.js"
import type { ColumnLayout } from "./use-column-layout.svelte.js"
import type { FlashAndScroll } from "./use-flash-and-scroll.svelte.js"

/** A grid's selection: the ids of its columns, and its places among the rows. */
export type ActiveCell = {
  columnIds: ReadonlySet<string>
  rowRange: { min: number; max: number }
} | null

/**
 * What the pieces share. Read a property where you use it (`context.isLoading`,
 * not `const { isLoading } = context`): it is a getter, and Svelte tracks it.
 * `table` never changes, so that one may be destructured.
 */
export interface DataTableContext<
  TData extends RowData,
> extends FlashAndScroll {
  /**
   * The TanStack table. Read it in markup, a `$derived` or an `$effect` and
   * Svelte tracks what you read; a state slice is `table.atoms.sorting.get()`.
   */
  readonly table: DataTableInstance<TData>
  readonly columns: DataTableColumns<TData>
  readonly isLoading: boolean
  /**
   * Whether the features are known. Until then a body draws no rows, only its
   * children, or every row of a paged table would show first.
   */
  readonly isReady: boolean
  /** What an open row shows. The cells and headers are in the columns. */
  readonly expandedRow: Snippet<[{ row: DataTableRow<TData> }]> | undefined
  /** Each column's width and pin offset, the same in every row. */
  readonly layout: ColumnLayout
  /** For a body that draws only the rows in view: keep the widths they have. */
  readonly fixColumns: () => void
  /** What a grid has selected, to mark its headers and rows. */
  activeCell: ActiveCell
  /**
   * Selects a row or drops it. With Shift: every row from the last one to this
   * one, in the order shown.
   */
  readonly toggleRowSelection: (rowId: string, shiftKey: boolean) => void
  /** The box the rows scroll in. `DataTable` sets it. */
  scrollContainer: HTMLElement | null
  /**
   * How far the edge of a column without a width of its own is dragged. The
   * table itself tracks the others, in `columnResizing`.
   */
  flexResize: { columnId: string; offset: number } | undefined
  /** The column order while one is dragged. The page hears of the drop only. */
  columnDrag: string[] | undefined
  /** How to draw a group's row. The nested `DataTableGroupedRows` sets it. */
  groupedRows: GroupedRowsSetup<TData> | undefined
}

export const dataTableKey = Symbol("niko-table")

/** The table of the `DataTableRoot` around this component. */
export function useDataTable<TData extends RowData>(): DataTableContext<TData> {
  const context = getContext<DataTableContext<TData> | undefined>(dataTableKey)
  if (!context) {
    throw new Error("useDataTable must be used within DataTableRoot")
  }
  return context
}

/**
 * Highlight what just changed, and scroll to it.
 *
 * @example
 * const { flashRows, flashCells } = useDataTableFlash()
 * flashRows([order.id])
 * flashCells([{ rowId: order.id, columnId: "status" }])
 */
export function useDataTableFlash() {
  const { flashRows, flashCells } = useDataTable()
  return { flashRows, flashCells }
}

/** Scroll to a row by its place among the rows shown, in every kind of body. */
export function useDataTableScroll() {
  const { scrollRowIntoView } = useDataTable()
  return { scrollRowIntoView }
}
