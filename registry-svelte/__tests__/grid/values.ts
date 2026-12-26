/** The rows of the tests, for the fixtures too. */
import type { DataGridContext } from "#lib/components/niko-table/grid/hooks/use-data-grid-context.js"
import type {
  CellState,
  GridRow,
} from "#lib/components/niko-table/grid/types/grid-cell.js"
import type { DataTableContext } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"

/** `GridProbe.svelte` puts what the last grid shares here. */
export const probe = {} as {
  grid: DataGridContext<GridRow>
  table: DataTableContext<GridRow>
}

export const valid = (raw: string): CellState<string> => ({
  raw,
  value: raw,
  status: "valid",
})
export const resolveCell = (
  _columnId: string,
  raw: string,
): CellState<string> =>
  raw ? valid(raw) : { raw: "", value: null, status: "empty" }

/** `count` rows of `ids`: `a0`, `b0`, … */
export const gridRows = (count: number, ids = ["a", "b"]): GridRow[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `r${i}`,
    ...Object.fromEntries(ids.map(id => [id, valid(`${id}${i}`)])),
  }))

export const rawOf = (row: GridRow | undefined, id: string) =>
  (row?.[id] as CellState<string> | undefined)?.raw
