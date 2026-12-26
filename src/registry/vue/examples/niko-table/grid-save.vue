<script setup lang="ts">
import { ref } from "vue"
import { CircleAlert, Loader2, Save } from "@lucide/vue"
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
import DataGridToolbar from "@/components/niko-table/grid/components/DataGridToolbar.vue"
import GridRowMenu from "@/components/niko-table/grid/components/GridRowMenu.vue"
import DataGrid from "@/components/niko-table/grid/core/DataGrid.vue"
import DataGridCell from "@/components/niko-table/grid/core/DataGridCell.vue"
import { useDataGrid } from "@/components/niko-table/grid/lib/use-data-grid"
import { useGridChanges } from "@/components/niko-table/grid/lib/use-grid-changes"
import type {
  CellState,
  GridRow,
} from "@/components/niko-table/grid/types/grid-cell"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

const FIELDS = [
  { id: "name", label: "Name" },
  { id: "email", label: "Email" },
  { id: "role", label: "Role" },
]

const resolveCell = (_columnId: string, raw: string): CellState<string> => ({
  raw,
  value: raw || null,
  status: raw ? "valid" : "empty",
})
const rawOf = (row: GridRow, id: string) =>
  (row[id] as CellState<string> | undefined)?.raw ?? ""

const member = (id: string, name: string, email: string, role: string) => ({
  id,
  name: resolveCell("name", name),
  email: resolveCell("email", email),
  role: resolveCell("role", role),
})
/** The rows your server has. A change to one of them is an update. */
const initialRows: GridRow[] = [
  member("u1", "Bailey Chen", "bailey@acme.io", "Admin"),
  member("u2", "Noah Park", "noah@acme.io", "Editor"),
]

const grid = useDataGrid<GridRow>({
  columnIds: FIELDS.map(field => field.id),
  createEmptyRow: id => ({ id }),
  initialRows,
})
const changes = useGridChanges(grid, {
  initialRows,
  // Typing the old value back is no change.
  isEqual: (a, b) => FIELDS.every(({ id }) => rawOf(a, id) === rawOf(b, id)),
})

const isSaving = ref(false)
const result = ref<{ message: string; hasFailed: boolean }>()

async function save() {
  const sent = changes.getChangeSet()
  isSaving.value = true
  try {
    // Your request goes here. This server refuses new rows without name or email.
    await new Promise(resolve => setTimeout(resolve, 700))
  } catch {
    result.value = {
      hasFailed: true,
      message: "Save failed. Your changes are still here.",
    }
    return
  } finally {
    isSaving.value = false
  }
  const failedIds = sent.created
    .filter(row => !rawOf(row, "name").trim() || !rawOf(row, "email").trim())
    .map(row => row.id)
  const succeededIds = [
    ...[...sent.created, ...sent.updated].map(row => row.id),
    ...sent.deleted,
  ].filter(id => !failedIds.includes(id))

  changes.reconcile({ succeededIds, failedIds, sent })

  const failed = failedIds.length
  result.value = {
    hasFailed: failed > 0,
    message:
      `Saved ${sent.created.length - failed} new, ${sent.updated.length} updated, ${sent.deleted.length} removed.` +
      (failed
        ? ` ${failed} ${failed === 1 ? "row" : "rows"} stayed unsaved. New rows need a Name and Email before they can be saved.`
        : ""),
  }
}

const columns: DataTableColumns<GridRow> = FIELDS.map(({ id, label }) => ({
  id,
  accessorFn: row => rawOf(row, id),
  header: label,
  size: 220,
  meta: { label },
}))

const cellClass = () =>
  "border-r border-border p-0 align-middle last:border-r-0"
const rowClass = (row: GridRow) =>
  changes.failedRowIds.has(row.id) ? "bg-destructive/10" : undefined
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
        <DataGridAddRows :count="1" />
        <div class="ms-auto flex items-center gap-3">
          <Badge v-if="changes.isDirty" variant="secondary">
            {{ changes.dirtyRowIds.size }} unsaved
            {{ changes.dirtyRowIds.size === 1 ? "change" : "changes" }}
          </Badge>
          <span v-else class="text-sm text-muted-foreground">
            All changes saved
          </span>
          <Button
            size="sm"
            :disabled="!changes.isDirty || isSaving"
            @click="save"
          >
            <Loader2 v-if="isSaving" class="animate-spin" />
            <Save v-else />
            Save
          </Button>
        </div>
      </DataGridToolbar>
      <p
        v-if="result && !isSaving"
        role="status"
        :class="[
          'flex items-start gap-1.5 px-1 text-sm',
          result.hasFailed ? 'text-destructive' : 'text-muted-foreground',
        ]"
      >
        <CircleAlert v-if="result.hasFailed" class="mt-0.5 size-4 shrink-0" />
        {{ result.message }}
      </p>
      <DataTable :max-height="320">
        <DataTableHeader />
        <DataTableVirtualizedBody
          :estimate-size="37"
          fixed-row-height
          :cell-class="cellClass"
          :row-class="rowClass"
        >
          <DataTableRowContextMenuSlot>
            <GridRowMenu />
          </DataTableRowContextMenuSlot>
        </DataTableVirtualizedBody>
      </DataTable>
    </DataGrid>

    <!-- For the demo below this one, which shows the state. Not needed. -->
    <slot :grid="grid" :changes="changes" />
  </DataTableRoot>
</template>
