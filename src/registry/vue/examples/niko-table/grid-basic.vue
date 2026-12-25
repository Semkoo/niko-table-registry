<script setup lang="ts">
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
import DataTableRowContextMenuSlot from "@/components/niko-table/components/DataTableRowContextMenuSlot.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import DataTableVirtualizedBody from "@/components/niko-table/core/DataTableVirtualizedBody.vue"
import GridTextCell from "@/components/niko-table/grid/cells/GridTextCell.vue"
import DataGridAddRows from "@/components/niko-table/grid/components/DataGridAddRows.vue"
import DataGridClipboard from "@/components/niko-table/grid/components/DataGridClipboard.vue"
import DataGridFillHandle from "@/components/niko-table/grid/components/DataGridFillHandle.vue"
import DataGridPasteHint from "@/components/niko-table/grid/components/DataGridPasteHint.vue"
import DataGridToolbar from "@/components/niko-table/grid/components/DataGridToolbar.vue"
import GridRowMenu from "@/components/niko-table/grid/components/GridRowMenu.vue"
import DataGrid from "@/components/niko-table/grid/core/DataGrid.vue"
import DataGridCell from "@/components/niko-table/grid/core/DataGridCell.vue"
import { useDataGrid } from "@/components/niko-table/grid/lib/use-data-grid"
import type {
  CellState,
  GridRow,
} from "@/components/niko-table/grid/types/grid-cell"
import type { DataTableColumns } from "@/components/niko-table/types"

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
    FIELDS.map((field, i) => [field.id, resolveCell(field.id, texts[i] ?? "")]),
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
}))

const cellClass = () =>
  "border-r border-border p-0 align-middle last:border-r-0"
</script>

<template>
  <DataTableRoot :data="grid.rows" :columns="columns">
    <template
      v-for="{ id, label } in FIELDS"
      :key="id"
      #[`${id}-cell`]="{ row }"
    >
      <DataGridCell :row="row.original" :column-id="id">
        <GridTextCell :resolve-cell="resolveCell" :placeholder="label" />
      </DataGridCell>
    </template>

    <DataGrid :grid="grid" class="space-y-2">
      <DataTableColumnResize />
      <DataGridClipboard :resolve-cell="resolveCell" />
      <DataGridFillHandle />
      <DataGridToolbar>
        <DataGridAddRows :count="3" />
        <DataGridPasteHint />
      </DataGridToolbar>
      <DataTable :max-height="360">
        <DataTableHeader />
        <DataTableVirtualizedBody
          :estimate-size="37"
          fixed-row-height
          :cell-class="cellClass"
        >
          <DataTableRowContextMenuSlot>
            <GridRowMenu />
          </DataTableRowContextMenuSlot>
        </DataTableVirtualizedBody>
      </DataTable>
    </DataGrid>

    <!-- For the demo below this one, which shows the state. Not needed. -->
    <slot :grid="grid" />
  </DataTableRoot>
</template>
