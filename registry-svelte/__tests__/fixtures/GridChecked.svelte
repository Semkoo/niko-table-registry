<script lang="ts">
  /** Checks a page's own rows after each edit, as the validation page shows. */
  import {
    useDataGrid,
    type DataGridState,
  } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
  import type { GridRow } from "#lib/components/niko-table/grid/types/grid-cell.js"
  import { rawOf, resolveCell } from "../grid/values"

  let {
    rows,
    onRowsChange,
    onCheck,
  }: {
    rows: { value: GridRow[] }
    onRowsChange: (next: GridRow[]) => void
    onCheck: (grid: DataGridState<GridRow>) => void
  } = $props()

  const grid = useDataGrid<GridRow>({
    columnIds: ["a", "b"],
    createEmptyRow: id => ({ id }),
    rows: () => rows.value,
    onRowsChange: next => onRowsChange(next),
  })
  const check = (row: GridRow) =>
    rawOf(row, "b") === "checked"
      ? row
      : { ...row, b: resolveCell("b", "checked") }

  $effect(() => {
    void grid.lastCommit
    onCheck(grid)
    grid.updateRows(all => all.map(check), { history: false })
  })
</script>

{grid.rows.map(row => rawOf(row, "b")).join()}
