<script setup lang="ts">
import { computed } from "vue"
import DataTableColumnActions from "@/components/niko-table/components/DataTableColumnActions.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnHideOptions from "@/components/niko-table/components/DataTableColumnHideOptions.vue"
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableRowContextMenuSlot from "@/components/niko-table/components/DataTableRowContextMenuSlot.vue"
import DataTableViewDndMenu from "@/components/niko-table/components/DataTableViewDndMenu.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import DataTableVirtualizedBody from "@/components/niko-table/core/DataTableVirtualizedBody.vue"
import GridTextCell from "@/components/niko-table/grid/cells/GridTextCell.vue"
import DataGridAddColumnButton from "@/components/niko-table/grid/components/DataGridAddColumnButton.vue"
import DataGridAddRows from "@/components/niko-table/grid/components/DataGridAddRows.vue"
import DataGridClipboard from "@/components/niko-table/grid/components/DataGridClipboard.vue"
import DataGridToolbar from "@/components/niko-table/grid/components/DataGridToolbar.vue"
import GridColumnMenuOptions from "@/components/niko-table/grid/components/GridColumnMenuOptions.vue"
import GridRowMenu from "@/components/niko-table/grid/components/GridRowMenu.vue"
import DataGrid from "@/components/niko-table/grid/core/DataGrid.vue"
import DataGridCell from "@/components/niko-table/grid/core/DataGridCell.vue"
import DataGridColumns from "@/components/niko-table/grid/core/DataGridColumns.vue"
import { useDataGrid } from "@/components/niko-table/grid/lib/use-data-grid"
import { useGridColumns } from "@/components/niko-table/grid/lib/use-grid-columns"
import type {
  CellState,
  GridRow,
} from "@/components/niko-table/grid/types/grid-cell"
import type { DataTableColumns } from "@/components/niko-table/types"

/** What someone typed or pasted, as a cell. Any text is fine here. */
const resolveCell = (_columnId: string, raw: string): CellState<string> => ({
  raw,
  value: raw || null,
  status: raw ? "valid" : "empty",
})
const feature = (id: string, name: string, owner: string, status: string) => ({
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

const columns = computed<DataTableColumns<GridRow>>(() =>
  gridColumns.columns.map(({ id, label, width }) => ({
    id,
    accessorFn: row => (row[id] as CellState<string> | undefined)?.raw ?? "",
    header: label,
    size: width,
    meta: { label },
  })),
)

const cellClass = () =>
  "border-r border-border p-0 align-middle last:border-r-0"
</script>

<template>
  <DataTableRoot
    :data="grid.rows"
    :columns="columns"
    :column-order="gridColumns.columnIds"
    @update:column-order="gridColumns.reorderColumns"
  >
    <template #header>
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnActions>
          <DataTableColumnHideOptions />
          <GridColumnMenuOptions />
        </DataTableColumnActions>
      </DataTableColumnHeader>
    </template>
    <template
      v-for="{ id, label } in gridColumns.columns"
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
      <DataGridColumns :columns="gridColumns">
        <DataGridToolbar>
          <DataGridAddRows :count="3" />
          <DataGridAddColumnButton />
          <DataTableViewDndMenu />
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
      </DataGridColumns>
    </DataGrid>

    <!-- For the demo below this one, which shows the state. Not needed. -->
    <slot :grid="grid" :columns="gridColumns" />
  </DataTableRoot>
</template>
