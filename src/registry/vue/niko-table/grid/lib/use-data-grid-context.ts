import {
  inject,
  onScopeDispose,
  type ComputedRef,
  type InjectionKey,
  type Ref,
  type ShallowReactive,
  type ShallowRef,
} from "vue"
import type { DataTableRow } from "../../types"
import type {
  CellPosition,
  CellState,
  CopiedRange,
  GridRow,
  SelectionBounds,
} from "../types/grid-cell"
import type { DataGridState } from "./use-data-grid"

/** Added by `DataGridClipboard`. */
export interface ClipboardFeature {
  /** The cells with the copy outline. */
  copiedRange: Readonly<Ref<CopiedRange | null>>
  copySelection: () => void
  cutSelection: () => void
  pasteFromClipboard: () => void
  clearCopiedRange: () => void
  /** Whether there is a `resolveCell` to read pasted text with. */
  canPaste: ComputedRef<boolean>
}

/** Added by `DataGridFillHandle`. */
export interface FillFeature {
  /** The cells the drag would fill, with the ones it copies. */
  fillBounds: Readonly<Ref<SelectionBounds | null>>
  startFill: (event: MouseEvent) => void
  fillDown: () => void
}

/** Added by `DataGridMove`. */
export interface MoveFeature {
  /** Where the dragged cells would land. */
  moveBounds: Readonly<Ref<SelectionBounds | null>>
  startMove: (event: MouseEvent, from: CellPosition) => void
}

/** Added by `DataGridRowReorder`. */
export interface RowReorderFeature {
  draggingRowId: Readonly<Ref<string | null>>
  startRowReorder: (event: MouseEvent, rowId: string) => void
}

export interface GridFeatures {
  clipboard?: ClipboardFeature
  fill?: FillFeature
  move?: MoveFeature
  rowReorder?: RowReorderFeature
}

export interface DataGridContext<TRow extends GridRow> {
  grid: DataGridState<TRow>
  /** The rows as shown, after sorting and filtering. */
  rows: ComputedRef<readonly DataTableRow<TRow>[]>
  /** The editable columns that are shown, in the order shown. */
  columnIds: ComputedRef<readonly string[]>
  /** The place of a row among `rows`. TanStack's `row.index` is another one. */
  displayIndexOf: (rowId: string) => number | undefined
  /** The selected rectangle, in places among `rows` and `columnIds`. */
  selectionBounds: ComputedRef<SelectionBounds | null>
  hasSelection: ComputedRef<boolean>
  selectRange: (bounds: SelectionBounds) => void
  /** Select a whole column, or let go of it when it is selected. */
  selectColumn: (columnId: string) => void
  /** Select a whole row, or let go of it when it is selected. */
  selectRow: (rowId: string) => void
  /** Put this value in every selected cell. */
  fillSelectionWith: (next: CellState<string>) => void
  /** Empty the selected cells. */
  /** Empties the selected cells, or those of `bounds`. */
  clearSelection: (bounds?: SelectionBounds) => void
  deleteSelectedRows: () => void
  insertRowsAbove: () => void
  insertRowsBelow: () => void
  moveFocus: (rows: number, columns: number, extend?: boolean) => void
  /** Go to the next cell. After the last one it adds a row. */
  tabNext: (reverse: boolean) => void
  onCellMouseDown: (cell: CellPosition, event: MouseEvent) => void
  /** The pieces inside `DataGrid` that add something to its cells. */
  features: ShallowReactive<GridFeatures>
  /** The element of `DataGrid`. */
  root: Readonly<ShallowRef<HTMLElement | null>>
}

// The context is generic, an injection key is not: `useDataGridContext<TRow>()`
// puts the row type back.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const dataGridKey: InjectionKey<DataGridContext<any>> =
  Symbol("niko-grid")

/** The grid of the `DataGrid` around this component. */
export function useDataGridContext<
  TRow extends GridRow = GridRow,
>(): DataGridContext<TRow> {
  const context = inject(dataGridKey, undefined)
  if (!context) {
    throw new Error("useDataGridContext must be used within DataGrid")
  }
  return context as DataGridContext<TRow>
}

/** Add a feature to the cells for as long as this component is there. */
export function provideGridFeature<Name extends keyof GridFeatures>(
  name: Name,
  feature: NonNullable<GridFeatures[Name]>,
) {
  const { features } = useDataGridContext()
  features[name] = feature
  onScopeDispose(() => {
    if (features[name] === feature) features[name] = undefined
  })
}

/**
 * The drag of `DataGridRowReorder`, for the grip in your own cell. Undefined
 * without that piece.
 */
export function useDataGridRowReorder(): RowReorderFeature | undefined {
  return useDataGridContext().features.rowReorder
}
