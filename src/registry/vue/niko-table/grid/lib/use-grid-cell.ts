import { inject, type ComputedRef, type InjectionKey } from "vue"
import type { CellState } from "../types/grid-cell"

/**
 * Turns what was typed or pasted into a cell. One function for the whole grid:
 * the cells, `DataGridClipboard` and `DataGridColumns` take the same one.
 */
export type ResolveCell = (columnId: string, raw: string) => CellState<string>

/** What the cell of the `DataGridCell` around a component knows. */
export interface GridCellContext {
  rowId: ComputedRef<string>
  columnId: ComputedRef<string>
  cell: ComputedRef<CellState<string>>
  /** The active cell. */
  isFocused: ComputedRef<boolean>
  /** Inside the selected rectangle. */
  isSelected: ComputedRef<boolean>
  /** Its editor is open. */
  isEditing: ComputedRef<boolean>
  /** The column needs a value: tell screen readers. */
  required: ComputedRef<boolean>
  /** The key that opened the editor by typing. */
  editSeed: ComputedRef<string | null>
  startEditing: () => void
  /** Close the editor. */
  stopEditing: () => void
  /** Save this value. */
  commit: (next: CellState<string>) => void
  /** Save it to every selected cell. */
  fillSelection: (next: CellState<string>) => void
  /** Make another cell active: `(1, 0)` is the one below. */
  moveFocus: (rows: number, columns: number) => void
  tabNext: (reverse: boolean) => void
}

export const gridCellKey: InjectionKey<GridCellContext> =
  Symbol("niko-grid-cell")

/**
 * The cell this component is in. Build your own kind of cell with it.
 *
 * @example
 * const { cell, isEditing, commit, stopEditing } = useGridCell()
 */
export function useGridCell(): GridCellContext {
  const context = inject(gridCellKey, undefined)
  if (!context) {
    throw new Error("useGridCell must be used within DataGridCell")
  }
  return context
}
