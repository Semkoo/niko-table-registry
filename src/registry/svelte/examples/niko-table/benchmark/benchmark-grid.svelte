<script lang="ts">
  import { renderSnippet } from "@tanstack/svelte-table"
  /**
   * Niko Grid as the Performance page's benchmark runs it: the same rows and
   * columns as the table, every cell editable, with clipboard, fill and undo.
   */
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/data-table-column-sort-menu.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/data-table-virtualized-body.svelte"
  import GridCheckboxCell from "#lib/components/niko-table/grid/cells/grid-checkbox-cell.svelte"
  import GridDateCell from "#lib/components/niko-table/grid/cells/grid-date-cell.svelte"
  import GridNumberCell from "#lib/components/niko-table/grid/cells/grid-number-cell.svelte"
  import GridSelectCell from "#lib/components/niko-table/grid/cells/grid-select-cell.svelte"
  import GridTextCell from "#lib/components/niko-table/grid/cells/grid-text-cell.svelte"
  import DataGridClipboard from "#lib/components/niko-table/grid/components/data-grid-clipboard.svelte"
  import DataGridFillHandle from "#lib/components/niko-table/grid/components/data-grid-fill-handle.svelte"
  import DataGrid from "#lib/components/niko-table/grid/core/data-grid.svelte"
  import DataGridCell from "#lib/components/niko-table/grid/core/data-grid-cell.svelte"
  import { useDataGrid } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
  import type { GridRow } from "#lib/components/niko-table/grid/types/grid-cell.js"
  import type {
    DataTableColumns,
    DataTableRow,
  } from "#lib/components/niko-table/types.js"
  import { Checkbox } from "#lib/components/ui/checkbox/index.js"
  import BenchmarkTarget from "./benchmark-target.svelte"
  import BenchmarkToolbar from "./benchmark-toolbar.svelte"
  import {
    COLUMNS,
    FIRST_ROWS,
    makeGridRows,
    paste,
    resolveCell,
    ROW_HEIGHT,
    STATUSES,
    variantOf,
    type BenchmarkColumn,
    type BenchmarkCommands,
  } from "./rows.js"

  type Cell = { row: DataTableRow<GridRow>; column: BenchmarkColumn }

  const STATUS_OPTIONS = STATUSES.map(value => ({ label: value, value }))

  const columns: DataTableColumns<GridRow> = [
    {
      id: "select",
      size: 44,
      enableSorting: false,
      enableHiding: false,
      enableResizing: false,
    },
    ...COLUMNS.map(column => ({
      id: column.id,
      size: column.size,
      accessorFn: (row: GridRow) => {
        const cell = row[column.id]
        return typeof cell === "object" && cell != null ? cell.raw : ""
      },
      meta: { label: column.label, variant: variantOf(column.type) },
      cell: ({ row }: { row: Cell["row"] }) =>
        renderSnippet(cell, { row, column }),
    })),
  ]
  const grid = useDataGrid<GridRow>({
    columnIds: COLUMNS.map(column => column.id),
    createEmptyRow: id => ({ id }),
    maxRows: 1_000_000,
    initialRows: makeGridRows(FIRST_ROWS),
  })
  const commands: BenchmarkCommands = {
    // Not an edit: loading rows leaves nothing to undo.
    rows: count => {
      const rows = makeGridRows(Number(count))
      grid.updateRows(() => rows, { history: false })
    },
    edit: text =>
      grid.setCell("row-0", "name", resolveCell("name", String(text))),
    paste: text => grid.updateRows(rows => paste(rows, String(text))),
    undo: () => grid.undo(),
    redo: () => grid.redo(),
  }
  const cellClass = (_row: GridRow, columnId: string) =>
    columnId === "select"
      ? "align-middle"
      : "border-border border-r p-0 align-middle last:border-r-0"
</script>

{#snippet cell({ row, column }: Cell)}
  <DataGridCell row={row.original} columnId={column.id}>
    {#if column.type === "number"}
      <GridNumberCell {resolveCell} />
    {:else if column.type === "select"}
      <GridSelectCell options={STATUS_OPTIONS} placeholder={column.label} />
    {:else if column.type === "date"}
      <GridDateCell />
    {:else if column.type === "checkbox"}
      <GridCheckboxCell label={column.label} />
    {:else}
      <GridTextCell {resolveCell} />
    {/if}
  </DataGridCell>
{/snippet}

<DataTableRoot data={grid.rows} {columns} getRowId={row => row.id}>
  {#snippet header()}
    <DataTableColumnHeader>
      <DataTableColumnTitle /><DataTableColumnSortMenu />
    </DataTableColumnHeader>
  {/snippet}
  {#snippet selectHeader({ table })}
    <Checkbox
      bind:checked={
        () => table.getIsAllRowsSelected(),
        checked => table.toggleAllRowsSelected(checked)
      }
      aria-label="Select all rows"
    />
  {/snippet}
  {#snippet selectCell({ row })}
    <Checkbox
      bind:checked={
        () => row.getIsSelected(), checked => row.toggleSelected(checked)
      }
      aria-label="Select row"
    />
  {/snippet}
  <DataGrid {grid} class="space-y-2 outline-none">
    <DataGridClipboard {resolveCell} />
    <DataGridFillHandle />
    <BenchmarkTarget {commands} />
    <BenchmarkToolbar />
    <DataTable height={420}>
      <DataTableHeader />
      <DataTableVirtualizedBody
        estimateSize={ROW_HEIGHT}
        fixedRowHeight
        {cellClass}
      />
    </DataTable>
  </DataGrid>
</DataTableRoot>
