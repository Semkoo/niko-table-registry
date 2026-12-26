<script lang="ts">
  /** The state card of the other grid demos, with the state of the table too. */
  import type { DataGridState } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
  import type { GridRow } from "#lib/components/niko-table/grid/types/grid-cell.js"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import GridStateCard from "../grid-basic-state/grid-state-card.svelte"

  let {
    grid,
    columnCount,
    onReset,
  }: {
    grid: DataGridState<GridRow>
    columnCount: number
    onReset: () => void
  } = $props()

  const { table } = useDataTable()
  const state = $derived.by(() => {
    const { atoms } = table
    const visibility = atoms.columnVisibility.get()
    const { start = [], end = [] } = atoms.columnPinning.get()
    return {
      "Search Query": atoms.globalFilter.get(),
      "Selected Rows": Object.keys(atoms.rowSelection.get()),
      "Active Filters": atoms.columnFilters.get(),
      Sorting: atoms.sorting
        .get()
        .map(({ id, desc }) => `${id} ${desc ? "desc" : "asc"}`)
        .join(", "),
      "Hidden Columns": Object.keys(visibility).filter(id => !visibility[id]),
      "Pinned Columns": `${start.length} Left, ${end.length} Right`,
    }
  })
</script>

<GridStateCard
  {grid}
  more={{ ...state, "Dynamic Columns": columnCount }}
  {onReset}
/>
