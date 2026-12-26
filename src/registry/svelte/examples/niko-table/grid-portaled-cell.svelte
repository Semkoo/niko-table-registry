<script lang="ts">
  import DataTableColumnResize from "#lib/components/niko-table/components/data-table-column-resize.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/data-table-virtualized-body.svelte"
  import GridTextCell from "#lib/components/niko-table/grid/cells/grid-text-cell.svelte"
  import DataGridAddRows from "#lib/components/niko-table/grid/components/data-grid-add-rows.svelte"
  import DataGridToolbar from "#lib/components/niko-table/grid/components/data-grid-toolbar.svelte"
  import DataGrid from "#lib/components/niko-table/grid/core/data-grid.svelte"
  import DataGridCell from "#lib/components/niko-table/grid/core/data-grid-cell.svelte"
  import { useDataGrid } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
  import type {
    CellState,
    GridRow,
  } from "#lib/components/niko-table/grid/types/grid-cell.js"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import SwatchCell from "./grid-portaled-cell/swatch-cell.svelte"

  const PALETTE = [
    { name: "Red", hex: "#ef4444" },
    { name: "Orange", hex: "#f97316" },
    { name: "Amber", hex: "#f59e0b" },
    { name: "Green", hex: "#22c55e" },
    { name: "Teal", hex: "#14b8a6" },
    { name: "Blue", hex: "#3b82f6" },
    { name: "Indigo", hex: "#6366f1" },
    { name: "Violet", hex: "#8b5cf6" },
    { name: "Pink", hex: "#ec4899" },
    { name: "Slate", hex: "#64748b" },
  ]

  /** A colour that is not in the palette stays, in red, with the reason. */
  function resolveCell(columnId: string, raw: string): CellState<string> {
    const text = raw.trim()
    if (!text) return { raw, value: null, status: "empty" }
    if (columnId === "color" && !PALETTE.some(({ name }) => name === text)) {
      const error = `Unknown color "${text}"`
      return { raw, value: null, status: "invalid", error }
    }
    return { raw, value: text, status: "valid" }
  }

  const label = (id: string, name: string, color: string): GridRow => ({
    id,
    label: resolveCell("label", name),
    color: resolveCell("color", color),
  })
  const grid = useDataGrid<GridRow>({
    columnIds: ["label", "color"],
    createEmptyRow: id => ({ id }),
    initialRows: [
      label("r1", "Backlog", "Slate"),
      label("r2", "In progress", "Blue"),
      label("r3", "Blocked", "Red"),
      label("r4", "Done", "Green"),
    ],
  })

  const textOf = (id: string) => (row: GridRow) =>
    (row[id] as CellState<string> | undefined)?.raw ?? ""
  const columns: DataTableColumns<GridRow> = [
    { id: "label", accessorFn: textOf("label"), header: "Label", size: 220 },
    { id: "color", accessorFn: textOf("color"), header: "Color", size: 200 },
  ]

  const cellClass = () =>
    "border-r border-border p-0 align-middle last:border-r-0"
</script>

<DataTableRoot data={grid.rows} {columns}>
  {#snippet labelCell({ row })}
    <DataGridCell row={row.original} columnId="label">
      <GridTextCell {resolveCell} placeholder="Status name" />
    </DataGridCell>
  {/snippet}
  {#snippet colorCell({ row })}
    <DataGridCell row={row.original} columnId="color">
      <SwatchCell palette={PALETTE} />
    </DataGridCell>
  {/snippet}

  <DataGrid {grid} class="space-y-2">
    <DataTableColumnResize />
    <DataGridToolbar>
      <DataGridAddRows count={1} />
      <span class="ms-auto text-sm text-muted-foreground">
        Double-click a Color cell to open the palette.
      </span>
    </DataGridToolbar>
    <DataTable maxHeight={320}>
      <DataTableHeader />
      <DataTableVirtualizedBody estimateSize={37} fixedRowHeight {cellClass} />
    </DataTable>
  </DataGrid>
</DataTableRoot>
