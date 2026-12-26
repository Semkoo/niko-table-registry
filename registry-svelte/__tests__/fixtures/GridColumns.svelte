<script lang="ts">
  /** A grid whose columns people can change. */
  import DataTableColumnActions from "#lib/components/niko-table/components/DataTableColumnActions.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/DataTableColumnHeader.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/DataTableColumnTitle.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import DataGrid from "#lib/components/niko-table/grid/core/DataGrid.svelte"
  import DataGridColumns from "#lib/components/niko-table/grid/core/DataGridColumns.svelte"
  import DataGridAddColumnButton from "#lib/components/niko-table/grid/components/DataGridAddColumnButton.svelte"
  import GridColumnMenuOptions from "#lib/components/niko-table/grid/components/GridColumnMenuOptions.svelte"
  import type { DataGridState } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
  import type { GridColumns } from "#lib/components/niko-table/grid/hooks/use-grid-columns.svelte.js"
  import type {
    CellState,
    GridRow,
  } from "#lib/components/niko-table/grid/types/grid-cell.js"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { rawOf } from "../grid/values"

  let {
    grid,
    columns,
  }: { grid: DataGridState<GridRow>; columns: GridColumns } = $props()

  const tableColumns: DataTableColumns<GridRow> = $derived(
    columns.columns.map(({ id, label }) => ({
      id,
      accessorFn: row => rawOf(row, id) ?? "",
      header: label,
      meta: { label },
    })),
  )
  const refuse = (_id: string, raw: string): CellState<string> => ({
    raw,
    value: null,
    status: "invalid",
    error: "Expected a number",
  })
</script>

<DataTableRoot data={grid.rows} columns={tableColumns}>
  {#snippet header()}
    <DataTableColumnHeader>
      <DataTableColumnTitle />
      <DataTableColumnActions><GridColumnMenuOptions /></DataTableColumnActions>
    </DataTableColumnHeader>
  {/snippet}
  <DataGrid {grid}>
    <DataGridColumns
      {columns}
      columnTypes={[
        { value: "text", label: "Text" },
        { value: "number", label: "Number" },
      ]}
      resolveCell={refuse}
    >
      <DataGridAddColumnButton />
      <DataTable><DataTableHeader /><DataTableBody /></DataTable>
    </DataGridColumns>
  </DataGrid>
</DataTableRoot>
