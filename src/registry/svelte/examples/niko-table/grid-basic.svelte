<script lang="ts">
  import type { Snippet } from "svelte"
  import { renderSnippet } from "@tanstack/svelte-table"
  import DataTableColumnResize from "#lib/components/niko-table/components/data-table-column-resize.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/data-table-row-context-menu-slot.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/data-table-virtualized-body.svelte"
  import GridTextCell from "#lib/components/niko-table/grid/cells/grid-text-cell.svelte"
  import DataGridAddRows from "#lib/components/niko-table/grid/components/data-grid-add-rows.svelte"
  import DataGridClipboard from "#lib/components/niko-table/grid/components/data-grid-clipboard.svelte"
  import DataGridFillHandle from "#lib/components/niko-table/grid/components/data-grid-fill-handle.svelte"
  import DataGridPasteHint from "#lib/components/niko-table/grid/components/data-grid-paste-hint.svelte"
  import DataGridToolbar from "#lib/components/niko-table/grid/components/data-grid-toolbar.svelte"
  import GridRowMenu from "#lib/components/niko-table/grid/components/grid-row-menu.svelte"
  import DataGrid from "#lib/components/niko-table/grid/core/data-grid.svelte"
  import DataGridCell from "#lib/components/niko-table/grid/core/data-grid-cell.svelte"
  import {
    useDataGrid,
    type DataGridState,
  } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
  import type {
    CellState,
    GridRow,
  } from "#lib/components/niko-table/grid/types/grid-cell.js"
  import type {
    DataTableCellContext,
    DataTableColumns,
  } from "#lib/components/niko-table/types.js"

  /** For the demo below this one, which shows the state. Not needed. */
  let { children }: { children?: Snippet<[{ grid: DataGridState<GridRow> }]> } =
    $props()

  const FIELDS = [
    { id: "task", label: "Task" },
    { id: "assignee", label: "Assignee" },
    { id: "status", label: "Status" },
  ]

  /** What someone typed or pasted, as a cell. Any text is fine here. */
  const resolveCell = (_columnId: string, raw: string): CellState<string> => ({
    raw,
    value: raw || null,
    status: raw ? "valid" : "empty",
  })

  const task = (id: string, ...texts: string[]): GridRow => ({
    id,
    ...Object.fromEntries(
      FIELDS.map((field, i) => [
        field.id,
        resolveCell(field.id, texts[i] ?? ""),
      ]),
    ),
  })

  const grid = useDataGrid<GridRow>({
    columnIds: FIELDS.map(field => field.id),
    createEmptyRow: id => ({ id }),
    initialRows: [
      task("r1", "Draft proposal", "Bailey", "In progress"),
      task("r2", "Review PR", "Noah", "Blocked"),
      task("r3", "Ship release", "Mia", "Todo"),
    ],
  })

  const columns: DataTableColumns<GridRow> = FIELDS.map(({ id, label }) => ({
    id,
    accessorFn: row => (row[id] as CellState<string> | undefined)?.raw ?? "",
    header: label,
    size: 200,
    meta: { label },
    cell: context => renderSnippet(gridCell, context),
  }))

  const cellClass = () =>
    "border-r border-border p-0 align-middle last:border-r-0"
</script>

{#snippet gridCell({ row, column }: DataTableCellContext<GridRow>)}
  <DataGridCell row={row.original} columnId={column.id}>
    <GridTextCell {resolveCell} placeholder={column.columnDef.meta?.label} />
  </DataGridCell>
{/snippet}

<DataTableRoot data={grid.rows} {columns}>
  <DataGrid {grid} class="space-y-2">
    <DataTableColumnResize />
    <DataGridClipboard {resolveCell} />
    <DataGridFillHandle />
    <DataGridToolbar>
      <DataGridAddRows count={3} />
      <DataGridPasteHint />
    </DataGridToolbar>
    <DataTable maxHeight={360}>
      <DataTableHeader />
      <DataTableVirtualizedBody estimateSize={37} fixedRowHeight {cellClass}>
        <DataTableRowContextMenuSlot>
          <GridRowMenu />
        </DataTableRowContextMenuSlot>
      </DataTableVirtualizedBody>
    </DataTable>
  </DataGrid>
  {@render children?.({ grid })}
</DataTableRoot>
