<script lang="ts">
  import type { Snippet } from "svelte"
  import { renderSnippet } from "@tanstack/svelte-table"
  import { z } from "zod"
  import DataTableColumnResize from "#lib/components/niko-table/components/data-table-column-resize.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/data-table-virtualized-body.svelte"
  import GridTextCell from "#lib/components/niko-table/grid/cells/grid-text-cell.svelte"
  import DataGridAddRows from "#lib/components/niko-table/grid/components/data-grid-add-rows.svelte"
  import DataGridClipboard from "#lib/components/niko-table/grid/components/data-grid-clipboard.svelte"
  import DataGridFillHandle from "#lib/components/niko-table/grid/components/data-grid-fill-handle.svelte"
  import DataGridPasteHint from "#lib/components/niko-table/grid/components/data-grid-paste-hint.svelte"
  import DataGridToolbar from "#lib/components/niko-table/grid/components/data-grid-toolbar.svelte"
  import DataGrid from "#lib/components/niko-table/grid/core/data-grid.svelte"
  import DataGridCell from "#lib/components/niko-table/grid/core/data-grid-cell.svelte"
  import {
    useDataGrid,
    type DataGridState,
  } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
  import type {
    CellState,
    GridRow,
  } from "#lib/components/niko-table/grid/types/grid-cell.js"
  import type {
    DataTableColumns,
    DataTableRow,
  } from "#lib/components/niko-table/types.js"
  import { Badge } from "#lib/components/ui/badge/index.js"

  /** For the demo below this one, which shows the state. Not needed. */
  let {
    children,
  }: {
    children?: Snippet<[{ grid: DataGridState<GridRow>; invalidCount: number }]>
  } = $props()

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
  type Field = (typeof FIELDS)[number]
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
    // The same row when nothing changed, or the effect below never stops.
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
  $effect(() => {
    void grid.lastCommit
    grid.updateRows(rows => rows.map(checkEnd), { history: false })
  })

  const invalidCount = $derived(
    grid.rows.filter(row =>
      FIELDS.some(({ id }) => cellOf(row, id)?.status === "invalid"),
    ).length,
  )

  const columns: DataTableColumns<GridRow> = FIELDS.map(field => ({
    id: field.id,
    accessorFn: row => cellOf(row, field.id)?.raw ?? "",
    header: () => renderSnippet(gridHeader, field),
    size: field.size,
    meta: { label: field.label },
    cell: ({ row }) => renderSnippet(gridCell, { row, field }),
  }))

  const cellClass = () =>
    "border-r border-border p-0 align-middle last:border-r-0"
</script>

{#snippet gridHeader({ label, isRequired }: Field)}
  {label}
  {#if isRequired}
    <span aria-hidden="true" class="font-semibold text-destructive">*</span>
  {/if}
{/snippet}

{#snippet gridCell({
  row,
  field,
}: {
  row: DataTableRow<GridRow>
  field: Field
})}
  <DataGridCell
    row={row.original}
    columnId={field.id}
    required={field.isRequired}
  >
    <GridTextCell {resolveCell} placeholder={field.placeholder} />
  </DataGridCell>
{/snippet}

<DataTableRoot data={grid.rows} {columns}>
  <DataGrid {grid} class="space-y-2">
    <DataTableColumnResize />
    <DataGridClipboard {resolveCell} />
    <DataGridFillHandle />
    <DataGridToolbar>
      <DataGridAddRows count={1} />
      <DataGridPasteHint />
      {#if invalidCount}
        <Badge variant="destructive" class="ms-auto">
          {invalidCount}
          {invalidCount === 1 ? "row needs" : "rows need"} fixing
        </Badge>
      {:else}
        <Badge variant="secondary" class="ms-auto">All rows valid</Badge>
      {/if}
    </DataGridToolbar>
    <p class="px-1 text-sm text-muted-foreground">
      Hover a red cell for the reason. Try a bad date (2026-13-02), a 12-hour
      time, or an end time before the start.
    </p>
    <DataTable maxHeight={320}>
      <DataTableHeader />
      <DataTableVirtualizedBody estimateSize={37} fixedRowHeight {cellClass} />
    </DataTable>
  </DataGrid>
  {@render children?.({ grid, invalidCount })}
</DataTableRoot>
