<script setup lang="ts">
import { computed, watch } from "vue"
import { z } from "zod"
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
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
import DataGrid from "@/components/niko-table/grid/core/DataGrid.vue"
import DataGridCell from "@/components/niko-table/grid/core/DataGridCell.vue"
import { useDataGrid } from "@/components/niko-table/grid/lib/use-data-grid"
import type {
  CellState,
  GridRow,
} from "@/components/niko-table/grid/types/grid-cell"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"

const time = /^([01]\d|2[0-3]):[0-5]\d$/
const FIELDS = [
  {
    id: "date",
    label: "Date",
    placeholder: "YYYY-MM-DD",
    size: 170,
    isRequired: true,
    // Checks the format, and that the day exists.
    schema: z.iso.date("Use a real date, as YYYY-MM-DD"),
  },
  {
    id: "start",
    label: "Start Time",
    placeholder: "HH:MM",
    size: 170,
    isRequired: true,
    schema: z.string().regex(time, "Use 24-hour time, e.g. 09:30"),
  },
  {
    id: "end",
    label: "End Time",
    placeholder: "HH:MM",
    size: 170,
    isRequired: true,
    schema: z.string().regex(time, "Use 24-hour time, e.g. 17:00"),
  },
  {
    id: "venue",
    label: "Venue",
    placeholder: "Optional",
    size: 200,
    isRequired: false,
    schema: z.string(),
  },
]
const cellOf = (row: GridRow, id: string) =>
  row[id] as CellState<string> | undefined

/** One cell by itself. */
function resolveCell(columnId: string, raw: string): CellState<string> {
  const field = FIELDS.find(({ id }) => id === columnId)
  const text = raw.trim()
  if (!field || !text) {
    return { raw, value: null, status: field?.isRequired ? "empty" : "valid" }
  }
  const { success, error } = field.schema.safeParse(text)
  return success
    ? { raw, value: text, status: "valid" }
    : { raw, value: null, status: "invalid", error: error.issues[0]?.message }
}

/** The end time against the start time of its row. */
function checkEnd(row: GridRow): GridRow {
  const now = cellOf(row, "end")
  if (!now) return row
  // From the text, not from the status it has: that may be this rule's own.
  let end = resolveCell("end", now.raw)
  const start = cellOf(row, "start")
  if (
    end.status === "valid" &&
    start?.status === "valid" &&
    (end.value ?? "") <= (start.value ?? "")
  ) {
    const error = "End time must be after the start time"
    end = { ...end, status: "invalid", error }
  }
  // The same row when nothing changed, or the watcher below never stops.
  if (end.status === now.status && end.error === now.error) return row
  return { ...row, end }
}

const booking = (id: string, ...texts: string[]): GridRow =>
  checkEnd({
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
    booking("r1", "2026-07-20", "09:00", "10:30", "Rink A"),
    booking("r2", "2026-13-02", "18:00", "19:00", ""),
    booking("r3", "2026-07-21", "20:00", "19:15", "Rink B"),
  ],
})

// After each edit, paste and undo. `history: false`: a check is no undo step.
watch(
  () => grid.lastCommit,
  () => grid.updateRows(rows => rows.map(checkEnd), { history: false }),
)

const invalidCount = computed(
  () =>
    grid.rows.filter(row =>
      FIELDS.some(({ id }) => cellOf(row, id)?.status === "invalid"),
    ).length,
)

const columns: DataTableColumns<GridRow> = FIELDS.map(
  ({ id, label, size }) => ({
    id,
    accessorFn: row => cellOf(row, id)?.raw ?? "",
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
    <template
      v-for="{ id, label, isRequired } in FIELDS"
      :key="id"
      #[`${id}-header`]
    >
      {{ label }}
      <span
        v-if="isRequired"
        aria-hidden="true"
        class="font-semibold text-destructive"
        >*</span
      >
    </template>
    <template
      v-for="{ id, placeholder, isRequired } in FIELDS"
      :key="id"
      #[`${id}-cell`]="{ row }"
    >
      <DataGridCell :row="row.original" :column-id="id" :required="isRequired">
        <GridTextCell :resolve-cell="resolveCell" :placeholder="placeholder" />
      </DataGridCell>
    </template>

    <DataGrid :grid="grid" class="space-y-2">
      <DataTableColumnResize />
      <DataGridClipboard :resolve-cell="resolveCell" />
      <DataGridFillHandle />
      <DataGridToolbar>
        <DataGridAddRows :count="1" />
        <DataGridPasteHint />
        <Badge v-if="invalidCount" variant="destructive" class="ms-auto">
          {{ invalidCount }}
          {{ invalidCount === 1 ? "row needs" : "rows need" }} fixing
        </Badge>
        <Badge v-else variant="secondary" class="ms-auto">All rows valid</Badge>
      </DataGridToolbar>
      <p class="px-1 text-sm text-muted-foreground">
        Hover a red cell for the reason. Try a bad date (2026-13-02), a 12-hour
        time, or an end time before the start.
      </p>
      <DataTable :max-height="320">
        <DataTableHeader />
        <DataTableVirtualizedBody
          :estimate-size="37"
          fixed-row-height
          :cell-class="cellClass"
        />
      </DataTable>
    </DataGrid>

    <!-- For the demo below this one, which shows the state. Not needed. -->
    <slot :grid="grid" :invalid-count="invalidCount" />
  </DataTableRoot>
</template>
