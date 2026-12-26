import { getContext } from "svelte"
import type { CellState, GridRow } from "../types/grid-cell.js"

/**
 * Turns what was typed or pasted into a cell. One function for the whole grid:
 * the cells, `DataGridClipboard` and `DataGridColumns` take the same one.
 */
export type ResolveCell = (columnId: string, raw: string) => CellState<string>

/**
 * What the cell of the `DataGridCell` around a component knows. Read a property
 * where you use it (`cell.isEditing`): it is a getter, and Svelte tracks it.
 * The functions may be destructured.
 */
export interface GridCellContext {
  readonly rowId: string
  readonly columnId: string
  /** The row as you gave it to `DataGridCell`. */
  readonly row: GridRow
  readonly cell: CellState<string>
  /** The active cell. */
  readonly isFocused: boolean
  /** Inside the selected rectangle. */
  readonly isSelected: boolean
  /** Its editor is open. */
  readonly isEditing: boolean
  /** The column needs a value: tell screen readers. */
  readonly required: boolean
  /** The key that opened the editor by typing. */
  readonly editSeed: string | null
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

export const gridCellKey = Symbol("niko-grid-cell")

/**
 * The cell this component is in. Build your own kind of cell with it.
 *
 * @example
 * const grid = useGridCell()
 * // in the markup: {#if grid.isEditing}…{:else}{grid.cell.raw}{/if}
 */
export function useGridCell(): GridCellContext {
  const context = getContext<GridCellContext | undefined>(gridCellKey)
  if (!context) {
    throw new Error("useGridCell must be used within DataGridCell")
  }
  return context
}
