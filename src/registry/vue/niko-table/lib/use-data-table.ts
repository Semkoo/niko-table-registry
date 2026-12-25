import {
  inject,
  type ComputedRef,
  type InjectionKey,
  type ShallowRef,
} from "vue"
import type { RowData } from "@tanstack/vue-table"
import type {
  DataTableColumns,
  DataTableInstance,
  DataTableRow,
} from "../types"
import type { ColumnLayout } from "./use-column-layout"
import type { FlashAndScroll } from "./use-flash-and-scroll"

/** A grid's selection: the ids of its columns, and its places among the rows. */
export type ActiveCell = {
  columnIds: ReadonlySet<string>
  rowRange: { min: number; max: number }
} | null

export interface DataTableContext<
  TData extends RowData,
> extends FlashAndScroll {
  /**
   * The TanStack table. Read it in a template, a `computed` or a watcher and
   * Vue tracks what you read; a state slice is `table.atoms.sorting.get()`.
   */
  table: DataTableInstance<TData>
  columns: ComputedRef<DataTableColumns<TData>>
  isLoading: ComputedRef<boolean>
  /** The root's slots that a body draws. The cells and headers are columns. */
  slots: Readonly<{
    expanded?: (props: { row: DataTableRow<TData> }) => unknown
  }>
  /** Each column's width and pin offset, the same in every row. */
  layout: ComputedRef<ColumnLayout>
  /** For a body that draws only the rows in view: keep the widths they have. */
  fixColumns: () => void
  /**
   * How far the edge of a column without a width of its own is dragged. The
   * table itself tracks the others, in `columnResizing`.
   */
  flexResize: ShallowRef<{ columnId: string; offset: number } | undefined>
  /** What a grid has selected, to mark its headers and rows. */
  activeCell: ShallowRef<ActiveCell>
  /** The column order while a header is dragged, in place of the real one. */
  columnDrag: ShallowRef<string[] | undefined>
  /**
   * Toggle a row's selection. With `shiftKey`, selects every row between the
   * last toggled one and this one, in the order shown.
   */
  toggleRowSelection: (rowId: string, shiftKey: boolean) => void
}

// The context is generic, an injection key is not: `useDataTable<TData>()`
// puts the row type back.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const dataTableKey: InjectionKey<DataTableContext<any>> =
  Symbol("niko-table")

/** The table of the `DataTableRoot` around this component. */
export function useDataTable<TData extends RowData>(): DataTableContext<TData> {
  const context = inject(dataTableKey, undefined)
  if (!context) {
    throw new Error("useDataTable must be used within DataTableRoot")
  }
  return context as DataTableContext<TData>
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
