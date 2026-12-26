<script lang="ts">
  import { onMount } from "svelte"
  import CircleAlert from "@lucide/svelte/icons/circle-alert"
  import LoaderCircle from "@lucide/svelte/icons/loader-circle"
  import RotateCcw from "@lucide/svelte/icons/rotate-ccw"
  import Save from "@lucide/svelte/icons/save"
  import DataTableColumnResize from "#lib/components/niko-table/components/data-table-column-resize.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/data-table-row-context-menu-slot.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableSkeleton from "#lib/components/niko-table/core/data-table-skeleton.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/data-table-virtualized-body.svelte"
  import GridSelectCell from "#lib/components/niko-table/grid/cells/grid-select-cell.svelte"
  import GridTextCell from "#lib/components/niko-table/grid/cells/grid-text-cell.svelte"
  import DataGridAddRows from "#lib/components/niko-table/grid/components/data-grid-add-rows.svelte"
  import DataGridClipboard from "#lib/components/niko-table/grid/components/data-grid-clipboard.svelte"
  import DataGridFillHandle from "#lib/components/niko-table/grid/components/data-grid-fill-handle.svelte"
  import DataGridMove from "#lib/components/niko-table/grid/components/data-grid-move.svelte"
  import DataGridRedo from "#lib/components/niko-table/grid/components/data-grid-redo.svelte"
  import DataGridToolbar from "#lib/components/niko-table/grid/components/data-grid-toolbar.svelte"
  import DataGridUndo from "#lib/components/niko-table/grid/components/data-grid-undo.svelte"
  import GridRowMenu from "#lib/components/niko-table/grid/components/grid-row-menu.svelte"
  import DataGrid from "#lib/components/niko-table/grid/core/data-grid.svelte"
  import DataGridCell from "#lib/components/niko-table/grid/core/data-grid-cell.svelte"
  import { useDataGrid } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
  import { useGridChanges } from "#lib/components/niko-table/grid/hooks/use-grid-changes.svelte.js"
  import type {
    CellState,
    GridRow,
  } from "#lib/components/niko-table/grid/types/grid-cell.js"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from "#lib/components/ui/card/index.js"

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
  let saved = $state.raw<GridRow[]>([])
  let total = $state(0)

  const grid = useDataGrid<GridRow>({
    columnIds: FIELDS.map(({ id }) => id),
    createEmptyRow: id => ({ id }),
    initialRows: [],
    maxRows: 1000,
  })
  const changes = useGridChanges(grid, {
    isEqual: (a, b) =>
      FIELDS.every(({ id }) => textOf(a, id) === textOf(b, id)),
  })

  /** Show the server's rows, but keep what is not saved yet. */
  function showSaved(rows: GridRow[], keepEdits = true) {
    const unsaved = keepEdits ? changes.dirtyRowIds : new Set<string>()
    const before = new Set(saved.map(({ id }) => id))
    // A row nobody typed in yet is nothing to save, but it stays.
    const isLocal = ({ id }: GridRow) =>
      unsaved.has(id) || (keepEdits && !before.has(id))
    saved = rows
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
  let isFirstLoad = $state(true)
  let isFetching = $state(false)
  let isSaving = $state(false)
  let isPageWanted = false
  /**
   * Rows made here are at the end of the server's list once saved: they do not
   * count for where the next page starts.
   */
  const fetchedIds = new Set<string>()

  async function loadMore() {
    const hasMore = isFirstLoad || saved.length < total
    // Not while saving: a delete moves the server's rows, and a page would skip
    // one. It loads right after.
    if (isSaving) isPageWanted = true
    if (isSaving || isFetching || !hasMore) return
    isFetching = true
    try {
      const offset = saved.filter(({ id }) => fetchedIds.has(id)).length
      const page = await fetchEmployees(offset, PAGE_SIZE)
      const known = new Set(saved.map(({ id }) => id))
      for (const { id } of page.data) fetchedIds.add(id)
      total = page.total
      showSaved([
        ...saved,
        ...page.data.filter(({ id }) => !known.has(id)).map(toGridRow),
      ])
      isFirstLoad = false
    } finally {
      isFetching = false
    }
  }
  onMount(() => void loadMore())

  // ---- Saving ----
  let result = $state<{ saved: number; failed: number; reason?: string }>()
  const payload = $derived.by((): EmployeeChanges => {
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
    isSaving = true
    const { succeededIds, failedIds, failReason } = await saveEmployees(
      payload,
    ).catch(() => ({
      succeededIds: [],
      failedIds: sentIds,
      failReason: "The server did not answer. Your changes are still here.",
    }))
    // `sent`: what someone typed while the save ran stays unsaved.
    changes.reconcile({ succeededIds, failedIds, sent })
    isSaving = false
    result = {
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
    saved = [
      ...saved
        .filter(({ id }) => !deleted.has(id))
        .map(row => updated.get(row.id) ?? row),
      ...created,
    ]
    total += created.length - deleted.size

    if (isPageWanted) {
      isPageWanted = false
      void loadMore()
    }
  }

  function discard() {
    showSaved(saved, false)
    result = undefined
  }

  const invalidCount = $derived(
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

<DataTableRoot data={grid.rows} {columns} isLoading={isFirstLoad}>
  {#snippet nameCell({ row })}
    <DataGridCell row={row.original} columnId="name">
      <GridTextCell {resolveCell} placeholder="Name" />
    </DataGridCell>
  {/snippet}
  {#snippet emailCell({ row })}
    <DataGridCell row={row.original} columnId="email">
      <GridTextCell {resolveCell} placeholder="name@company.com" />
    </DataGridCell>
  {/snippet}
  {#snippet roleCell({ row })}
    <DataGridCell row={row.original} columnId="role">
      <GridSelectCell options={roleOptions} placeholder="Select…" />
    </DataGridCell>
  {/snippet}

  <DataGrid {grid} class="space-y-2">
    <DataTableColumnResize />
    <DataGridClipboard {resolveCell} />
    <DataGridFillHandle />
    <DataGridMove />
    <DataGridToolbar>
      <DataGridAddRows count={1} />
      <DataGridUndo />
      <DataGridRedo />
      <div class="ms-auto flex flex-wrap items-center gap-2">
        {#if invalidCount}
          <Badge variant="destructive">
            {invalidCount}
            {invalidCount === 1 ? "row needs" : "rows need"} fixing
          </Badge>
        {/if}
        {#if changes.isDirty}
          <Badge variant="outline">
            {changes.dirtyRowIds.size} unsaved
            {changes.dirtyRowIds.size === 1 ? "row" : "rows"}
          </Badge>
        {:else}
          <Badge variant="secondary">All changes saved</Badge>
        {/if}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!changes.isDirty || isSaving}
          onclick={discard}
        >
          <RotateCcw />
          Discard
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={!changes.isDirty ||
            !!invalidCount ||
            isSaving ||
            isFetching}
          onclick={save}
        >
          {#if isSaving}<LoaderCircle class="animate-spin" />{:else}<Save
            />{/if}
          Save
        </Button>
      </div>
    </DataGridToolbar>
    {#if result && !isSaving}
      <p
        role="status"
        class={[
          "px-1 text-xs",
          result.failed ? "text-destructive" : "text-muted-foreground",
        ]}
      >
        {#if result.failed}
          <CircleAlert class="mr-1 inline size-3.5" />
          Saved {result.saved}, {result.failed} failed. {result.reason}
        {:else}
          Saved {result.saved}
          {result.saved === 1 ? "change" : "changes"} to the server.
        {/if}
      </p>
    {/if}
    <DataTable maxHeight={410}>
      <DataTableHeader />
      <DataTableVirtualizedBody
        estimateSize={37}
        fixedRowHeight
        {cellClass}
        {rowClass}
        onNearEnd={loadMore}
      >
        <DataTableSkeleton rows={10} />
        <DataTableRowContextMenuSlot>
          <GridRowMenu />
        </DataTableRowContextMenuSlot>
      </DataTableVirtualizedBody>
    </DataTable>
    <div
      role="status"
      class="flex items-center justify-between text-xs text-muted-foreground"
    >
      <span>
        {grid.rows.length} of {total} rows loaded. Scroll to load more.
      </span>
      {#if isFetching}
        <span class="flex items-center gap-1">
          <LoaderCircle class="size-3.5 animate-spin" />
          Loading more rows...
        </span>
      {/if}
    </div>
  </DataGrid>

  <!-- For this demo: what goes to the server. -->
  <Card>
    <CardHeader>
      <CardTitle>Server Changeset</CardTitle>
      <CardDescription>
        Rows come in from <code>fetchEmployees</code> as you scroll. Save sends
        this to <code>saveEmployees</code>. Remove the @ from an email to see it
        turn red at once. Clear a name and press Save to see the server refuse
        the row.
      </CardDescription>
    </CardHeader>
    <CardContent class="text-xs">
      <pre class="overflow-auto rounded bg-muted p-2">{JSON.stringify(
          payload,
          null,
          2,
        )}</pre>
    </CardContent>
  </Card>
</DataTableRoot>
