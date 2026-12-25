<script setup lang="ts">
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import DataTableVirtualizedBody from "@/components/niko-table/core/DataTableVirtualizedBody.vue"
import GridTextCell from "@/components/niko-table/grid/cells/GridTextCell.vue"
import DataGridAddRows from "@/components/niko-table/grid/components/DataGridAddRows.vue"
import DataGridToolbar from "@/components/niko-table/grid/components/DataGridToolbar.vue"
import DataGrid from "@/components/niko-table/grid/core/DataGrid.vue"
import DataGridCell from "@/components/niko-table/grid/core/DataGridCell.vue"
import { useDataGrid } from "@/components/niko-table/grid/lib/use-data-grid"
import type {
  CellState,
  GridRow,
} from "@/components/niko-table/grid/types/grid-cell"
import type { DataTableColumns } from "@/components/niko-table/types"
import SwatchCell from "./grid-portaled-cell/SwatchCell.vue"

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

<template>
  <DataTableRoot :data="grid.rows" :columns="columns">
    <template #label-cell="{ row }">
      <DataGridCell :row="row.original" column-id="label">
        <GridTextCell :resolve-cell="resolveCell" placeholder="Status name" />
      </DataGridCell>
    </template>
    <template #color-cell="{ row }">
      <DataGridCell :row="row.original" column-id="color">
        <SwatchCell :palette="PALETTE" />
      </DataGridCell>
    </template>

    <DataGrid :grid="grid" class="space-y-2">
      <DataTableColumnResize />
      <DataGridToolbar>
        <DataGridAddRows :count="1" />
        <span class="ms-auto text-sm text-muted-foreground">
          Double-click a Color cell to open the palette.
        </span>
      </DataGridToolbar>
      <DataTable :max-height="320">
        <DataTableHeader />
        <DataTableVirtualizedBody
          :estimate-size="37"
          fixed-row-height
          :cell-class="cellClass"
        />
      </DataTable>
    </DataGrid>
  </DataTableRoot>
</template>
