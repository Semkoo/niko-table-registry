<script lang="ts">
  import type { Snippet } from "svelte"
  import DataTableColumnResize from "#lib/components/niko-table/components/data-table-column-resize.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/data-table-row-context-menu-slot.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/data-table-virtualized-body.svelte"
  import GridCheckboxCell from "#lib/components/niko-table/grid/cells/grid-checkbox-cell.svelte"
  import GridDateCell from "#lib/components/niko-table/grid/cells/grid-date-cell.svelte"
  import GridNumberCell from "#lib/components/niko-table/grid/cells/grid-number-cell.svelte"
  import GridSelectCell from "#lib/components/niko-table/grid/cells/grid-select-cell.svelte"
  import GridTextCell from "#lib/components/niko-table/grid/cells/grid-text-cell.svelte"
  import DataGridClipboard from "#lib/components/niko-table/grid/components/data-grid-clipboard.svelte"
  import GridRowMenu from "#lib/components/niko-table/grid/components/grid-row-menu.svelte"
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
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"

  /** For the demo below this one, which shows the state. Not needed. */
  let { children }: { children?: Snippet<[{ grid: DataGridState<GridRow> }]> } =
    $props()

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

<DataTableRoot data={grid.rows} {columns}>
  {#snippet nameCell({ row })}
    <DataGridCell row={row.original} columnId="name">
      <GridTextCell {resolveCell} placeholder="Name" />
    </DataGridCell>
  {/snippet}
  {#snippet hoursCell({ row })}
    <DataGridCell row={row.original} columnId="hours">
      <GridNumberCell {resolveCell} placeholder="Hours" />
    </DataGridCell>
  {/snippet}
  {#snippet rateCell({ row })}
    <DataGridCell row={row.original} columnId="rate">
      <GridNumberCell {resolveCell} placeholder="Rate" format={formatRate} />
    </DataGridCell>
  {/snippet}
  {#snippet billableCell({ row })}
    <DataGridCell row={row.original} columnId="billable">
      <GridCheckboxCell label="Billable" />
    </DataGridCell>
  {/snippet}
  {#snippet dueCell({ row })}
    <DataGridCell row={row.original} columnId="due">
      <GridDateCell placeholder="Due" />
    </DataGridCell>
  {/snippet}
  {#snippet priorityCell({ row })}
    <DataGridCell row={row.original} columnId="priority">
      <GridSelectCell options={priorityOptions} placeholder="Select…" />
    </DataGridCell>
  {/snippet}

  <DataGrid {grid} class="space-y-2">
    <DataTableColumnResize />
    <DataGridClipboard {resolveCell} />
    <DataTable maxHeight={360}>
      <DataTableHeader />
      <DataTableVirtualizedBody estimateSize={37} fixedRowHeight {cellClass}>
        <DataTableRowContextMenuSlot>
          <GridRowMenu />
        </DataTableRowContextMenuSlot>
      </DataTableVirtualizedBody>
    </DataTable>
  </DataGrid>
  {@render children?.({ grid })}
</DataTableRoot>
