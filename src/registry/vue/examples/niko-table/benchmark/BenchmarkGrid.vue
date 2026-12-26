<script setup lang="ts">
/**
 * Niko Grid as the Performance page's benchmark runs it: the same rows and
 * columns as the table, every cell editable, with clipboard, fill and undo.
 */
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnSortMenu from "@/components/niko-table/components/DataTableColumnSortMenu.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import DataTableVirtualizedBody from "@/components/niko-table/core/DataTableVirtualizedBody.vue"
import GridCheckboxCell from "@/components/niko-table/grid/cells/GridCheckboxCell.vue"
import GridDateCell from "@/components/niko-table/grid/cells/GridDateCell.vue"
import GridNumberCell from "@/components/niko-table/grid/cells/GridNumberCell.vue"
import GridSelectCell from "@/components/niko-table/grid/cells/GridSelectCell.vue"
import GridTextCell from "@/components/niko-table/grid/cells/GridTextCell.vue"
import DataGridClipboard from "@/components/niko-table/grid/components/DataGridClipboard.vue"
import DataGridFillHandle from "@/components/niko-table/grid/components/DataGridFillHandle.vue"
import DataGrid from "@/components/niko-table/grid/core/DataGrid.vue"
import DataGridCell from "@/components/niko-table/grid/core/DataGridCell.vue"
import { useDataGrid } from "@/components/niko-table/grid/lib/use-data-grid"
import type { GridRow } from "@/components/niko-table/grid/types/grid-cell"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Checkbox } from "@/components/ui/checkbox"
import BenchmarkTarget from "./BenchmarkTarget.vue"
import BenchmarkToolbar from "./BenchmarkToolbar.vue"
import {
  COLUMNS,
  FIRST_ROWS,
  makeGridRows,
  paste,
  resolveCell,
  ROW_HEIGHT,
  STATUSES,
  variantOf,
  type BenchmarkCommands,
} from "./rows"

const STATUS_OPTIONS = STATUSES.map(value => ({ label: value, value }))

const columns: DataTableColumns<GridRow> = [
  {
    id: "select",
    size: 44,
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
  },
  ...COLUMNS.map(({ id, label, size, type }) => ({
    id,
    size,
    accessorFn: (row: GridRow) => {
      const cell = row[id]
      return typeof cell === "object" && cell != null ? cell.raw : ""
    },
    meta: { label, variant: variantOf(type) },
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

<template>
  <DataTableRoot
    :data="grid.rows"
    :columns="columns"
    :get-row-id="row => row.id"
  >
    <template #header>
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
      </DataTableColumnHeader>
    </template>
    <template #select-header="{ table }">
      <Checkbox
        :model-value="table.getIsAllRowsSelected()"
        aria-label="Select all rows"
        @update:model-value="table.toggleAllRowsSelected($event === true)"
      />
    </template>
    <template #select-cell="{ row }">
      <Checkbox
        :model-value="row.getIsSelected()"
        aria-label="Select row"
        @update:model-value="row.toggleSelected($event === true)"
      />
    </template>
    <template
      v-for="{ id, label, type } in COLUMNS"
      :key="id"
      #[`${id}-cell`]="{ row }"
    >
      <DataGridCell :row="row.original" :column-id="id">
        <GridNumberCell v-if="type === 'number'" :resolve-cell="resolveCell" />
        <GridSelectCell
          v-else-if="type === 'select'"
          :options="STATUS_OPTIONS"
          :placeholder="label"
        />
        <GridDateCell v-else-if="type === 'date'" />
        <GridCheckboxCell v-else-if="type === 'checkbox'" :label="label" />
        <GridTextCell v-else :resolve-cell="resolveCell" />
      </DataGridCell>
    </template>

    <DataGrid :grid="grid" class="space-y-2 outline-none">
      <DataGridClipboard :resolve-cell="resolveCell" />
      <DataGridFillHandle />
      <BenchmarkTarget :commands="commands" />
      <BenchmarkToolbar />
      <DataTable :height="420">
        <DataTableHeader />
        <DataTableVirtualizedBody
          :estimate-size="ROW_HEIGHT"
          fixed-row-height
          :cell-class="cellClass"
        />
      </DataTable>
    </DataGrid>
  </DataTableRoot>
</template>
