<script lang="ts">
  import type { Snippet } from "svelte"
  import { renderSnippet } from "@tanstack/svelte-table"
  import CircleAlert from "@lucide/svelte/icons/circle-alert"
  import LoaderCircle from "@lucide/svelte/icons/loader-circle"
  import Save from "@lucide/svelte/icons/save"
  import DataTableColumnResize from "#lib/components/niko-table/components/data-table-column-resize.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/data-table-row-context-menu-slot.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/data-table-virtualized-body.svelte"
  import GridTextCell from "#lib/components/niko-table/grid/cells/grid-text-cell.svelte"
  import DataGridAddRows from "#lib/components/niko-table/grid/components/data-grid-add-rows.svelte"
  import DataGridClipboard from "#lib/components/niko-table/grid/components/data-grid-clipboard.svelte"
  import DataGridFillHandle from "#lib/components/niko-table/grid/components/data-grid-fill-handle.svelte"
  import DataGridToolbar from "#lib/components/niko-table/grid/components/data-grid-toolbar.svelte"
  import GridRowMenu from "#lib/components/niko-table/grid/components/grid-row-menu.svelte"
  import DataGrid from "#lib/components/niko-table/grid/core/data-grid.svelte"
  import DataGridCell from "#lib/components/niko-table/grid/core/data-grid-cell.svelte"
  import {
    useDataGrid,
    type DataGridState,
  } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
  import {
    useGridChanges,
    type GridChanges,
  } from "#lib/components/niko-table/grid/hooks/use-grid-changes.svelte.js"
  import type {
    CellState,
    GridRow,
  } from "#lib/components/niko-table/grid/types/grid-cell.js"
  import type {
    DataTableCellContext,
    DataTableColumns,
  } from "#lib/components/niko-table/types.js"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"

  /** For the demo below this one, which shows the state. Not needed. */
  let {
    children,
  }: {
    children?: Snippet<
      [{ grid: DataGridState<GridRow>; changes: GridChanges<GridRow> }]
    >
  } = $props()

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

  let isSaving = $state(false)
  let result = $state<{ message: string; hasFailed: boolean }>()

  async function save() {
    const sent = changes.getChangeSet()
    isSaving = true
    try {
      // Your request goes here. This server refuses new rows without name or email.
      await new Promise(resolve => setTimeout(resolve, 700))
    } catch {
      result = {
        hasFailed: true,
        message: "Save failed. Your changes are still here.",
      }
      return
    } finally {
      isSaving = false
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
    result = {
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
    cell: context => renderSnippet(gridCell, context),
  }))

  const cellClass = () =>
    "border-r border-border p-0 align-middle last:border-r-0"
  const rowClass = (row: GridRow) =>
    changes.failedRowIds.has(row.id) ? "bg-destructive/10" : undefined
</script>

{#snippet gridCell({ row, column }: DataTableCellContext<GridRow>)}
  <DataGridCell row={row.original} columnId={column.id}>
    <GridTextCell {resolveCell} placeholder={column.columnDef.meta?.label} />
  </DataGridCell>
{/snippet}

<DataTableRoot data={grid.rows} {columns}>
  <DataGrid {grid} class="space-y-2">
    <DataTableColumnResize />
    <DataGridClipboard {resolveCell} />
    <DataGridFillHandle />
    <DataGridToolbar>
      <DataGridAddRows count={1} />
      <div class="ms-auto flex items-center gap-3">
        {#if changes.isDirty}
          <Badge variant="secondary">
            {changes.dirtyRowIds.size} unsaved
            {changes.dirtyRowIds.size === 1 ? "change" : "changes"}
          </Badge>
        {:else}
          <span class="text-sm text-muted-foreground">All changes saved</span>
        {/if}
        <Button
          type="button"
          size="sm"
          disabled={!changes.isDirty || isSaving}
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
          "flex items-start gap-1.5 px-1 text-sm",
          result.hasFailed ? "text-destructive" : "text-muted-foreground",
        ]}
      >
        {#if result.hasFailed}
          <CircleAlert class="mt-0.5 size-4 shrink-0" />
        {/if}
        {result.message}
      </p>
    {/if}
    <DataTable maxHeight={320}>
      <DataTableHeader />
      <DataTableVirtualizedBody
        estimateSize={37}
        fixedRowHeight
        {cellClass}
        {rowClass}
      >
        <DataTableRowContextMenuSlot>
          <GridRowMenu />
        </DataTableRowContextMenuSlot>
      </DataTableVirtualizedBody>
    </DataTable>
  </DataGrid>
  {@render children?.({ grid, changes })}
</DataTableRoot>
