import { getContext, onDestroy, untrack } from "svelte"
import type { DataTableRow } from "../../types.js"
import type {
  CellPosition,
  CellState,
  CopiedRange,
  GridRow,
  SelectionBounds,
} from "../types/grid-cell.js"
import type { DataGridState } from "./use-data-grid.svelte.js"

/** Added by `DataGridClipboard`. */
export interface ClipboardFeature {
  /** The cells with the copy outline. */
  readonly copiedRange: CopiedRange | null
  copySelection: () => void
  cutSelection: () => void
  pasteFromClipboard: () => void
  clearCopiedRange: () => void
  /** Whether there is a `resolveCell` to read pasted text with. */
  readonly canPaste: boolean
}

/** Added by `DataGridFillHandle`. */
export interface FillFeature {
  /** The cells the drag would fill, with the ones it copies. */
  readonly fillBounds: SelectionBounds | null
  startFill: (event: MouseEvent) => void
  fillDown: () => void
}

/** Added by `DataGridMove`. */
export interface MoveFeature {
  /** Where the dragged cells would land. */
  readonly moveBounds: SelectionBounds | null
  startMove: (event: MouseEvent, from: CellPosition) => void
}

/** Added by `DataGridRowReorder`. */
export interface RowReorderFeature {
  readonly draggingRowId: string | null
  startRowReorder: (event: MouseEvent, rowId: string) => void
}

export interface GridFeatures {
  clipboard?: ClipboardFeature
  fill?: FillFeature
  move?: MoveFeature
  rowReorder?: RowReorderFeature
}

/**
 * What the pieces in a grid share. Read a property where you use it
 * (`context.rows`, not `const { rows } = context`): it is a getter, and Svelte
 * tracks it. `grid` and the functions may be destructured.
 */
export interface DataGridContext<TRow extends GridRow> {
  readonly grid: DataGridState<TRow>
  /** The rows as shown, after sorting and filtering. */
  readonly rows: readonly DataTableRow<TRow>[]
  /** The editable columns that are shown, in the order shown. */
  readonly columnIds: readonly string[]
  /** The place of a row among `rows`. TanStack's `row.index` is another one. */
  displayIndexOf: (rowId: string) => number | undefined
  /** The selected rectangle, in places among `rows` and `columnIds`. */
  readonly selectionBounds: SelectionBounds | null
  readonly hasSelection: boolean
  selectRange: (bounds: SelectionBounds) => void
  /** Select a whole column, or let go of it when it is selected. */
  selectColumn: (columnId: string) => void
  /** Select a whole row, or let go of it when it is selected. */
  selectRow: (rowId: string) => void
  /** Put this value in every selected cell. */
  fillSelectionWith: (next: CellState<string>) => void
  /** Empty the selected cells, or those of `bounds`. */
  clearSelection: (bounds?: SelectionBounds) => void
  deleteSelectedRows: () => void
  insertRowsAbove: () => void
  insertRowsBelow: () => void
  moveFocus: (rows: number, columns: number, extend?: boolean) => void
  /** Go to the next cell. After the last one it adds a row. */
  tabNext: (reverse: boolean) => void
  onCellMouseDown: (cell: CellPosition, event: MouseEvent) => void
  /** The pieces inside `DataGrid` that add something to its cells. */
  features: GridFeatures
  /** The element of `DataGrid`. */
  readonly root: HTMLElement | null
}

export const dataGridKey = Symbol("niko-grid")

/** The grid of the `DataGrid` around this component. */
export function useDataGridContext<
  TRow extends GridRow = GridRow,
>(): DataGridContext<TRow> {
  const context = getContext<DataGridContext<TRow> | undefined>(dataGridKey)
  if (!context) {
    throw new Error("useDataGridContext must be used within DataGrid")
  }
  return context
}

/** Add a feature to the cells for as long as this component is there. */
export function provideGridFeature<Name extends keyof GridFeatures>(
  name: Name,
  feature: NonNullable<GridFeatures[Name]>,
) {
  const context = useDataGridContext()
  const set = (next: GridFeatures[Name]) => {
    context.features = { ...untrack(() => context.features), [name]: next }
  }
  set(feature)
  onDestroy(() => {
    if (context.features[name] === feature) set(undefined)
  })
}

/**
 * The drag of `DataGridRowReorder`, for the grip in your own cell. `current` is
 * undefined without that piece.
 */
export function useDataGridRowReorder(): {
  readonly current: RowReorderFeature | undefined
} {
  const context = useDataGridContext()
  return {
    get current() {
      return context.features.rowReorder
    },
  }
}
