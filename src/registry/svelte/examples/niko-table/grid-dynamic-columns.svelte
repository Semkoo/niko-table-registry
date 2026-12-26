<script lang="ts">
  import type { Snippet } from "svelte"
  import { renderSnippet } from "@tanstack/svelte-table"
  import DataTableColumnActions from "#lib/components/niko-table/components/DataTableColumnActions.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/DataTableColumnHeader.svelte"
  import DataTableColumnHideOptions from "#lib/components/niko-table/components/DataTableColumnHideOptions.svelte"
  import DataTableColumnResize from "#lib/components/niko-table/components/DataTableColumnResize.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/DataTableColumnTitle.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/DataTableRowContextMenuSlot.svelte"
  import DataTableViewDndMenu from "#lib/components/niko-table/components/DataTableViewDndMenu.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/DataTableVirtualizedBody.svelte"
  import GridTextCell from "#lib/components/niko-table/grid/cells/GridTextCell.svelte"
  import DataGridAddColumnButton from "#lib/components/niko-table/grid/components/DataGridAddColumnButton.svelte"
  import DataGridAddRows from "#lib/components/niko-table/grid/components/DataGridAddRows.svelte"
  import DataGridClipboard from "#lib/components/niko-table/grid/components/DataGridClipboard.svelte"
  import DataGridToolbar from "#lib/components/niko-table/grid/components/DataGridToolbar.svelte"
  import GridColumnMenuOptions from "#lib/components/niko-table/grid/components/GridColumnMenuOptions.svelte"
  import GridRowMenu from "#lib/components/niko-table/grid/components/GridRowMenu.svelte"
  import DataGrid from "#lib/components/niko-table/grid/core/DataGrid.svelte"
  import DataGridCell from "#lib/components/niko-table/grid/core/DataGridCell.svelte"
  import DataGridColumns from "#lib/components/niko-table/grid/core/DataGridColumns.svelte"
  import {
    useDataGrid,
    type DataGridState,
  } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
  import {
    useGridColumns,
    type GridColumns,
  } from "#lib/components/niko-table/grid/hooks/use-grid-columns.svelte.js"
  import type {
    CellState,
    GridRow,
  } from "#lib/components/niko-table/grid/types/grid-cell.js"
  import type {
    DataTableCellContext,
    DataTableColumns,
  } from "#lib/components/niko-table/types.js"

  /** For the demo below this one, which shows the state. Not needed. */
  let {
    children,
  }: {
    children?: Snippet<[{ grid: DataGridState<GridRow>; columns: GridColumns }]>
  } = $props()

  /** What someone typed or pasted, as a cell. Any text is fine here. */
  const resolveCell = (_columnId: string, raw: string): CellState<string> => ({
    raw,
    value: raw || null,
    status: raw ? "valid" : "empty",
  })
  const feature = (
    id: string,
    name: string,
    owner: string,
    status: string,
  ) => ({
    id,
    feature: resolveCell("feature", name),
    owner: resolveCell("owner", owner),
    status: resolveCell("status", status),
  })

  const gridColumns = useGridColumns({
    initialColumns: [
      { id: "feature", label: "Feature", type: "text", width: 200 },
      { id: "owner", label: "Owner", type: "text", width: 160 },
      { id: "status", label: "Status", type: "text", width: 160 },
    ],
  })

  const grid = useDataGrid<GridRow>({
    // A function, so the grid follows the columns.
    columnIds: () => gridColumns.columnIds,
    createEmptyRow: id => ({ id }),
    initialRows: [
      feature("r1", "Clipboard", "Bailey", "Done"),
      feature("r2", "Fill handle", "Noah", "In review"),
      feature("r3", "Dynamic columns", "Mia", "Building"),
    ],
  })

  const columns: DataTableColumns<GridRow> = $derived(
    gridColumns.columns.map(({ id, label, width }) => ({
      id,
      accessorFn: row => (row[id] as CellState<string> | undefined)?.raw ?? "",
      header: label,
      size: width,
      meta: { label },
      cell: context => renderSnippet(gridCell, context),
    })),
  )

  const cellClass = () =>
    "border-r border-border p-0 align-middle last:border-r-0"
</script>

{#snippet gridCell({ row, column }: DataTableCellContext<GridRow>)}
  <DataGridCell row={row.original} columnId={column.id}>
    <GridTextCell {resolveCell} placeholder={column.columnDef.meta?.label} />
  </DataGridCell>
{/snippet}

<DataTableRoot
  data={grid.rows}
  {columns}
  bind:columnOrder={
    () => [...gridColumns.columnIds], ids => gridColumns.reorderColumns(ids)
  }
>
  {#snippet header()}
    <DataTableColumnHeader>
      <DataTableColumnTitle />
      <DataTableColumnActions>
        <DataTableColumnHideOptions />
        <GridColumnMenuOptions />
      </DataTableColumnActions>
    </DataTableColumnHeader>
  {/snippet}

  <DataGrid {grid} class="space-y-2">
    <DataTableColumnResize />
    <DataGridClipboard {resolveCell} />
    <DataGridColumns columns={gridColumns}>
      <DataGridToolbar>
        <DataGridAddRows count={3} />
        <DataGridAddColumnButton />
        <DataTableViewDndMenu />
      </DataGridToolbar>
      <DataTable maxHeight={360}>
        <DataTableHeader />
        <DataTableVirtualizedBody estimateSize={37} fixedRowHeight {cellClass}>
          <DataTableRowContextMenuSlot>
            <GridRowMenu />
          </DataTableRowContextMenuSlot>
        </DataTableVirtualizedBody>
      </DataTable>
    </DataGridColumns>
  </DataGrid>
  {@render children?.({ grid, columns: gridColumns })}
</DataTableRoot>
