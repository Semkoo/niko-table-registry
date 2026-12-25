<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from "vue"
import { CircleAlert, Loader2, RotateCcw, Save } from "@lucide/vue"
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
import DataTableRowContextMenuSlot from "@/components/niko-table/components/DataTableRowContextMenuSlot.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import DataTableSkeleton from "@/components/niko-table/core/DataTableSkeleton.vue"
import DataTableVirtualizedBody from "@/components/niko-table/core/DataTableVirtualizedBody.vue"
import GridSelectCell from "@/components/niko-table/grid/cells/GridSelectCell.vue"
import GridTextCell from "@/components/niko-table/grid/cells/GridTextCell.vue"
import DataGridAddRows from "@/components/niko-table/grid/components/DataGridAddRows.vue"
import DataGridClipboard from "@/components/niko-table/grid/components/DataGridClipboard.vue"
import DataGridFillHandle from "@/components/niko-table/grid/components/DataGridFillHandle.vue"
import DataGridMove from "@/components/niko-table/grid/components/DataGridMove.vue"
import DataGridRedo from "@/components/niko-table/grid/components/DataGridRedo.vue"
import DataGridToolbar from "@/components/niko-table/grid/components/DataGridToolbar.vue"
import DataGridUndo from "@/components/niko-table/grid/components/DataGridUndo.vue"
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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

// ---- What goes over the wire: plain JSON ----
type Employee = { id: string; name: string; email: string; role: string }
type EmployeeChanges = {
  created: Employee[]
  updated: Employee[]
  deleted: string[]
}
type SaveResult = {
  succeededIds: string[]
  failedIds: string[]
  failReason?: string
}

// ---- Mock server: replace these two functions with your own ----
const FIRST_NAMES = ["Bailey", "Noah", "Mia", "Liam", "Ava", "Ethan", "Zoe"]
const LAST_NAMES = ["Chen", "Park", "Diaz", "Novak", "Osei", "Kaur"]
const ROLES = ["Admin", "Editor", "Viewer"]
const at = (list: string[], i: number) => list[i % list.length] ?? ""

const table = Array.from({ length: 400 }, (_, i): Employee => {
  const first = at(FIRST_NAMES, i)
  const last = at(LAST_NAMES, Math.floor(i / FIRST_NAMES.length))
  return {
    id: `emp-${i + 1}`,
    name: `${first} ${last}`,
    email: `${first}.${last}${i + 1}@acme.io`.toLowerCase(),
    role: at(ROLES, i),
  }
})
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/** `SELECT … ORDER BY id LIMIT … OFFSET …`, and a `COUNT(*)`. */
async function fetchEmployees(offset: number, limit: number) {
  await wait(400)
  return {
    data: table.slice(offset, offset + limit).map(row => ({ ...row })),
    total: table.length,
  }
}

/** An `INSERT`, `UPDATE` or `DELETE` per row, with its own outcome. */
async function saveEmployees(changes: EmployeeChanges): Promise<SaveResult> {
  await wait(600)
  const succeededIds = [...changes.deleted]
  const failedIds: string[] = []
  for (const row of [...changes.created, ...changes.updated]) {
    const isValid = !!row.name && row.email.includes("@")
    ;(isValid ? succeededIds : failedIds).push(row.id)
    if (!isValid) continue
    const index = table.findIndex(({ id }) => id === row.id)
    if (index < 0) table.push({ ...row })
    else table[index] = { ...row }
  }
  for (const id of changes.deleted) {
    const index = table.findIndex(row => row.id === id)
    if (index >= 0) table.splice(index, 1)
  }
  return {
    succeededIds,
    failedIds,
    failReason: failedIds.length
      ? "Rows need a name and a valid email."
      : undefined,
  }
}

// ---- Between the server's rows and the grid's ----
const FIELDS = [
  { id: "name", label: "Name" },
  { id: "email", label: "Email" },
  { id: "role", label: "Role" },
]
const roleOptions = ROLES.map(role => ({ label: role, value: role }))

/** A first check while people type. The server has the last word. */
function resolveCell(columnId: string, raw: string): CellState<string> {
  const text = raw.trim()
  if (!text) return { raw, value: null, status: "empty" }
  if (columnId === "email" && !text.includes("@")) {
    return { raw, value: null, status: "invalid", error: "Email needs an @" }
  }
  return { raw, value: text, status: "valid" }
}
const cellOf = (row: GridRow, id: string) =>
  row[id] as CellState<string> | undefined
const textOf = (row: GridRow, id: string) => cellOf(row, id)?.raw.trim() ?? ""

const toGridRow = ({ id, name, email, role }: Employee): GridRow => ({
  id,
  name: resolveCell("name", name),
  email: resolveCell("email", email),
  role: resolveCell("role", role),
})
const toEmployee = (row: GridRow): Employee => ({
  id: row.id,
  name: textOf(row, "name"),
  email: textOf(row, "email"),
  role: textOf(row, "role"),
})

// ---- The grid ----
const PAGE_SIZE = 50
/** The rows as the server has them. */
const saved = shallowRef<GridRow[]>([])
const total = ref(0)

const grid = useDataGrid<GridRow>({
  columnIds: FIELDS.map(({ id }) => id),
  createEmptyRow: id => ({ id }),
  initialRows: [],
  maxRows: 1000,
})
const changes = useGridChanges(grid, {
  isEqual: (a, b) => FIELDS.every(({ id }) => textOf(a, id) === textOf(b, id)),
})

/** Show the server's rows, but keep what is not saved yet. */
function showSaved(rows: GridRow[], keepEdits = true) {
  const unsaved = keepEdits ? changes.dirtyRowIds : new Set<string>()
  const before = new Set(saved.value.map(({ id }) => id))
  // A row nobody typed in yet is nothing to save, but it stays.
  const isLocal = ({ id }: GridRow) =>
    unsaved.has(id) || (keepEdits && !before.has(id))
  saved.value = rows
  changes.reset(rows)
  grid.updateRows(
    shown => {
      const local = new Map(shown.filter(isLocal).map(row => [row.id, row]))
      const isRemoved = (id: string) => unsaved.has(id) && !local.has(id)
      const known = new Set(rows.map(({ id }) => id))
      return [
        ...rows
          .filter(({ id }) => !isRemoved(id))
          .map(row => local.get(row.id) ?? row),
        ...[...local.values()].filter(({ id }) => !known.has(id)),
      ]
    },
    // Loading is no undo step.
    { history: false },
  )
}

// ---- Loading ----
const isFirstLoad = ref(true)
const isFetching = ref(false)
const isSaving = ref(false)
let isPageWanted = false
/**
 * Rows made here are at the end of the server's list once saved: they do not
 * count for where the next page starts.
 */
const fetchedIds = new Set<string>()

async function loadMore() {
  const hasMore = isFirstLoad.value || saved.value.length < total.value
  // Not while saving: a delete moves the server's rows, and a page would skip
  // one. It loads right after.
  if (isSaving.value) isPageWanted = true
  if (isSaving.value || isFetching.value || !hasMore) return
  isFetching.value = true
  try {
    const offset = saved.value.filter(({ id }) => fetchedIds.has(id)).length
    const page = await fetchEmployees(offset, PAGE_SIZE)
    const known = new Set(saved.value.map(({ id }) => id))
    for (const { id } of page.data) fetchedIds.add(id)
    total.value = page.total
    showSaved([
      ...saved.value,
      ...page.data.filter(({ id }) => !known.has(id)).map(toGridRow),
    ])
    isFirstLoad.value = false
  } finally {
    isFetching.value = false
  }
}
onMounted(loadMore)

// ---- Saving ----
const result = ref<{ saved: number; failed: number; reason?: string }>()
const payload = computed<EmployeeChanges>(() => {
  const { created, updated, deleted } = changes.getChangeSet()
  return {
    created: created.map(toEmployee),
    updated: updated.map(toEmployee),
    deleted,
  }
})

async function save() {
  const sent = changes.getChangeSet()
  const sentIds = [...changes.dirtyRowIds]
  isSaving.value = true
  const { succeededIds, failedIds, failReason } = await saveEmployees(
    payload.value,
  ).catch(() => ({
    succeededIds: [],
    failedIds: sentIds,
    failReason: "The server did not answer. Your changes are still here.",
  }))
  // `sent`: what someone typed while the save ran stays unsaved.
  changes.reconcile({ succeededIds, failedIds, sent })
  isSaving.value = false
  result.value = {
    saved: succeededIds.length,
    failed: failedIds.length,
    reason: failReason,
  }

  const done = new Set<string>(succeededIds)
  const deleted = new Set(sent.deleted.filter(id => done.has(id)))
  const updated = new Map(
    sent.updated.filter(({ id }) => done.has(id)).map(row => [row.id, row]),
  )
  const created = sent.created.filter(({ id }) => done.has(id))
  saved.value = [
    ...saved.value
      .filter(({ id }) => !deleted.has(id))
      .map(row => updated.get(row.id) ?? row),
    ...created,
  ]
  total.value += created.length - deleted.size

  if (isPageWanted) {
    isPageWanted = false
    void loadMore()
  }
}

function discard() {
  showSaved(saved.value, false)
  result.value = undefined
}

const invalidCount = computed(
  () =>
    grid.rows.filter(row =>
      FIELDS.some(({ id }) => cellOf(row, id)?.status === "invalid"),
    ).length,
)

const columns: DataTableColumns<GridRow> = FIELDS.map(({ id, label }) => ({
  id,
  accessorFn: row => cellOf(row, id)?.raw ?? "",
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
  <DataTableRoot :data="grid.rows" :columns="columns" :is-loading="isFirstLoad">
    <template #name-cell="{ row }">
      <DataGridCell :row="row.original" column-id="name">
        <GridTextCell :resolve-cell="resolveCell" placeholder="Name" />
      </DataGridCell>
    </template>
    <template #email-cell="{ row }">
      <DataGridCell :row="row.original" column-id="email">
        <GridTextCell
          :resolve-cell="resolveCell"
          placeholder="name@company.com"
        />
      </DataGridCell>
    </template>
    <template #role-cell="{ row }">
      <DataGridCell :row="row.original" column-id="role">
        <GridSelectCell :options="roleOptions" placeholder="Select…" />
      </DataGridCell>
    </template>

    <DataGrid :grid="grid" class="space-y-2">
      <DataTableColumnResize />
      <DataGridClipboard :resolve-cell="resolveCell" />
      <DataGridFillHandle />
      <DataGridMove />
      <DataGridToolbar>
        <DataGridAddRows :count="1" />
        <DataGridUndo />
        <DataGridRedo />
        <div class="ms-auto flex flex-wrap items-center gap-2">
          <Badge v-if="invalidCount" variant="destructive">
            {{ invalidCount }}
            {{ invalidCount === 1 ? "row needs" : "rows need" }} fixing
          </Badge>
          <Badge v-if="changes.isDirty" variant="outline">
            {{ changes.dirtyRowIds.size }} unsaved
            {{ changes.dirtyRowIds.size === 1 ? "row" : "rows" }}
          </Badge>
          <Badge v-else variant="secondary">All changes saved</Badge>
          <Button
            variant="ghost"
            size="sm"
            :disabled="!changes.isDirty || isSaving"
            @click="discard"
          >
            <RotateCcw />
            Discard
          </Button>
          <Button
            size="sm"
            :disabled="
              !changes.isDirty || !!invalidCount || isSaving || isFetching
            "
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
          'px-1 text-xs',
          result.failed ? 'text-destructive' : 'text-muted-foreground',
        ]"
      >
        <template v-if="result.failed">
          <CircleAlert class="mr-1 inline size-3.5" />
          Saved {{ result.saved }}, {{ result.failed }} failed.
          {{ result.reason }}
        </template>
        <template v-else>
          Saved {{ result.saved }}
          {{ result.saved === 1 ? "change" : "changes" }} to the server.
        </template>
      </p>
      <DataTable :max-height="410">
        <DataTableHeader />
        <DataTableVirtualizedBody
          :estimate-size="37"
          fixed-row-height
          :cell-class="cellClass"
          :row-class="rowClass"
          @near-end="loadMore"
        >
          <DataTableSkeleton :rows="10" />
          <DataTableRowContextMenuSlot>
            <GridRowMenu />
          </DataTableRowContextMenuSlot>
        </DataTableVirtualizedBody>
      </DataTable>
      <div
        role="status"
        class="flex items-center justify-between text-xs text-muted-foreground"
      >
        <span
          >{{ grid.rows.length }} of {{ total }} rows loaded. Scroll to load
          more.</span
        >
        <span v-if="isFetching" class="flex items-center gap-1">
          <Loader2 class="size-3.5 animate-spin" />
          Loading more rows...
        </span>
      </div>
    </DataGrid>

    <!-- For this demo: what goes to the server. -->
    <Card>
      <CardHeader>
        <CardTitle>Server Changeset</CardTitle>
        <CardDescription>
          Rows come in from <code>fetchEmployees</code> as you scroll. Save
          sends this to <code>saveEmployees</code>. Remove the @ from an email
          to see it turn red at once. Clear a name and press Save to see the
          server refuse the row.
        </CardDescription>
      </CardHeader>
      <CardContent class="text-xs">
        <pre class="overflow-auto rounded bg-muted p-2">{{ payload }}</pre>
      </CardContent>
    </Card>
  </DataTableRoot>
</template>
