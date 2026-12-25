<script setup lang="ts">
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
import DataTableRowContextMenuSlot from "@/components/niko-table/components/DataTableRowContextMenuSlot.vue"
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
import GridRowMenu from "@/components/niko-table/grid/components/GridRowMenu.vue"
import DataGrid from "@/components/niko-table/grid/core/DataGrid.vue"
import DataGridCell from "@/components/niko-table/grid/core/DataGridCell.vue"
import { useDataGrid } from "@/components/niko-table/grid/lib/use-data-grid"
import type {
  CellState,
  GridRow,
} from "@/components/niko-table/grid/types/grid-cell"
import type { DataTableColumns } from "@/components/niko-table/types"

const PRIORITIES = ["Low", "Medium", "High"]
const priorityOptions = PRIORITIES.map(name => ({ label: name, value: name }))

const FIELDS = [
  { id: "name", label: "Name", size: 180 },
  { id: "hours", label: "Hours", size: 110 },
  { id: "rate", label: "Rate", size: 120 },
  { id: "billable", label: "Billable", size: 100 },
  { id: "due", label: "Due", size: 150 },
  { id: "priority", label: "Priority", size: 140 },
]

/** Whether a text is right for its column. */
const RULES: Record<string, (text: string) => boolean> = {
  hours: text => Number.isFinite(Number(text)),
  rate: text => Number.isFinite(Number(text)),
  due: text => /^\d{4}-\d{2}-\d{2}$/.test(text),
  priority: text => PRIORITIES.includes(text),
}

/** What someone typed, picked or pasted, as a cell. */
function resolveCell(columnId: string, raw: string): CellState<string> {
  const text = raw.trim()
  if (columnId === "billable") {
    const isTicked = ["true", "1", "yes"].includes(text.toLowerCase())
    return { raw: `${isTicked}`, value: `${isTicked}`, status: "valid" }
  }
  if (!text) return { raw, value: null, status: "empty" }
  const isValid = RULES[columnId]?.(text) ?? true
  return {
    raw,
    value: isValid ? text : null,
    status: isValid ? "valid" : "invalid",
  }
}

const entry = (id: string, texts: Record<string, string>): GridRow => ({
  id,
  ...Object.fromEntries(
    FIELDS.map(field => [
      field.id,
      resolveCell(field.id, texts[field.id] ?? ""),
    ]),
  ),
})

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
})
const formatRate = (raw: string) => usd.format(Number(raw))

const grid = useDataGrid<GridRow>({
  columnIds: FIELDS.map(field => field.id),
  createEmptyRow: id => ({ id }),
  initialRows: [
    entry("r1", {
      name: "Design review",
      hours: "3",
      rate: "120",
      billable: "true",
      due: "2026-02-14",
      priority: "High",
    }),
    entry("r2", {
      name: "Standup",
      hours: "1",
      rate: "0",
      billable: "false",
      due: "2026-02-10",
      priority: "Low",
    }),
  ],
})

const columns: DataTableColumns<GridRow> = FIELDS.map(
  ({ id, label, size }) => ({
    id,
    accessorFn: row => (row[id] as CellState<string> | undefined)?.raw ?? "",
    header: label,
    size,
    meta: { label },
  }),
)

const cellClass = () =>
  "border-r border-border p-0 align-middle last:border-r-0"
</script>

<template>
  <DataTableRoot :data="grid.rows" :columns="columns">
    <template #name-cell="{ row }">
      <DataGridCell :row="row.original" column-id="name">
        <GridTextCell :resolve-cell="resolveCell" placeholder="Name" />
      </DataGridCell>
    </template>
    <template #hours-cell="{ row }">
      <DataGridCell :row="row.original" column-id="hours">
        <GridNumberCell :resolve-cell="resolveCell" placeholder="Hours" />
      </DataGridCell>
    </template>
    <template #rate-cell="{ row }">
      <DataGridCell :row="row.original" column-id="rate">
        <GridNumberCell
          :resolve-cell="resolveCell"
          placeholder="Rate"
          :format="formatRate"
        />
      </DataGridCell>
    </template>
    <template #billable-cell="{ row }">
      <DataGridCell :row="row.original" column-id="billable">
        <GridCheckboxCell label="Billable" />
      </DataGridCell>
    </template>
    <template #due-cell="{ row }">
      <DataGridCell :row="row.original" column-id="due">
        <GridDateCell placeholder="Due" />
      </DataGridCell>
    </template>
    <template #priority-cell="{ row }">
      <DataGridCell :row="row.original" column-id="priority">
        <GridSelectCell :options="priorityOptions" placeholder="Select…" />
      </DataGridCell>
    </template>

    <DataGrid :grid="grid" class="space-y-2">
      <DataTableColumnResize />
      <DataGridClipboard :resolve-cell="resolveCell" />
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
