<script lang="ts">
  import type { Snippet } from "svelte"
  import { renderSnippet } from "@tanstack/svelte-table"
  import Plus from "@lucide/svelte/icons/plus"
  import DataTableClearFilter from "#lib/components/niko-table/components/DataTableClearFilter.svelte"
  import DataTableColumnActions from "#lib/components/niko-table/components/DataTableColumnActions.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/DataTableColumnHeader.svelte"
  import DataTableColumnHideOptions from "#lib/components/niko-table/components/DataTableColumnHideOptions.svelte"
  import DataTableColumnPinOptions from "#lib/components/niko-table/components/DataTableColumnPinOptions.svelte"
  import DataTableColumnResize from "#lib/components/niko-table/components/DataTableColumnResize.svelte"
  import DataTableColumnSortOptions from "#lib/components/niko-table/components/DataTableColumnSortOptions.svelte"
  import DataTableExportButton from "#lib/components/niko-table/components/DataTableExportButton.svelte"
  import DataTableFacetedFilter from "#lib/components/niko-table/components/DataTableFacetedFilter.svelte"
  import DataTableFilterMenu from "#lib/components/niko-table/components/DataTableFilterMenu.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/DataTableRowContextMenuSlot.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/DataTableSearchFilter.svelte"
  import DataTableSortMenu from "#lib/components/niko-table/components/DataTableSortMenu.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/DataTableToolbarSection.svelte"
  import DataTableViewDndMenu from "#lib/components/niko-table/components/DataTableViewDndMenu.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/DataTableVirtualizedBody.svelte"
  import GridCheckboxCell from "#lib/components/niko-table/grid/cells/GridCheckboxCell.svelte"
  import GridDateCell from "#lib/components/niko-table/grid/cells/GridDateCell.svelte"
  import GridNumberCell from "#lib/components/niko-table/grid/cells/GridNumberCell.svelte"
  import GridSelectCell from "#lib/components/niko-table/grid/cells/GridSelectCell.svelte"
  import GridTextCell from "#lib/components/niko-table/grid/cells/GridTextCell.svelte"
  import DataGridAddColumnButton from "#lib/components/niko-table/grid/components/DataGridAddColumnButton.svelte"
  import DataGridAddRows from "#lib/components/niko-table/grid/components/DataGridAddRows.svelte"
  import DataGridClearAll from "#lib/components/niko-table/grid/components/DataGridClearAll.svelte"
  import DataGridClipboard from "#lib/components/niko-table/grid/components/DataGridClipboard.svelte"
  import DataGridCrossHighlight from "#lib/components/niko-table/grid/components/DataGridCrossHighlight.svelte"
  import DataGridFillHandle from "#lib/components/niko-table/grid/components/DataGridFillHandle.svelte"
  import DataGridMove from "#lib/components/niko-table/grid/components/DataGridMove.svelte"
  import DataGridPasteHint from "#lib/components/niko-table/grid/components/DataGridPasteHint.svelte"
  import DataGridRedo from "#lib/components/niko-table/grid/components/DataGridRedo.svelte"
  import DataGridRowReorder from "#lib/components/niko-table/grid/components/DataGridRowReorder.svelte"
  import DataGridShortcutsButton from "#lib/components/niko-table/grid/components/DataGridShortcutsButton.svelte"
  import DataGridStatusBar from "#lib/components/niko-table/grid/components/DataGridStatusBar.svelte"
  import DataGridToolbar from "#lib/components/niko-table/grid/components/DataGridToolbar.svelte"
  import DataGridUndo from "#lib/components/niko-table/grid/components/DataGridUndo.svelte"
  import GridColumnMenuOptions from "#lib/components/niko-table/grid/components/GridColumnMenuOptions.svelte"
  import GridRowMenu from "#lib/components/niko-table/grid/components/GridRowMenu.svelte"
  import DataGrid from "#lib/components/niko-table/grid/core/DataGrid.svelte"
  import DataGridCell from "#lib/components/niko-table/grid/core/DataGridCell.svelte"
  import DataGridColumns from "#lib/components/niko-table/grid/core/DataGridColumns.svelte"
  import {
    useDataGrid,
    type DataGridState,
  } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
  import {
    useGridColumns,
    type GridColumnSpec,
  } from "#lib/components/niko-table/grid/hooks/use-grid-columns.svelte.js"
  import type {
    CellState,
    GridRow,
  } from "#lib/components/niko-table/grid/types/grid-cell.js"
  import type {
    DataTableColumns,
    DataTableRow,
  } from "#lib/components/niko-table/types.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import { Checkbox } from "#lib/components/ui/checkbox/index.js"
  import GutterCell from "./GutterCell.svelte"
  import SelectableTitle from "./SelectableTitle.svelte"
  import SelectedRowsBar from "./SelectedRowsBar.svelte"

  let {
    toolbar,
    children,
  }: {
    /** Search and filters of your own. Leave it out to keep these. */
    toolbar?: Snippet
    /** What goes below the grid. */
    children?: Snippet<[{ grid: DataGridState<GridRow>; columnCount: number }]>
  } = $props()

  // ---- Sample data: the same each time, so the server and browser agree ----
  const FIRST = [
    "Bailey",
    "Olivia",
    "Noah",
    "Mia",
    "Liam",
    "Emma",
    "Ava",
    "Kai",
  ]
  const LAST = ["Kohler", "Hansen", "Reilly", "Nolan", "Abbott", "Lynch"]
  const TEAMS = ["Falcons", "Titans", "Rovers", "Wolves", "Hawks", "Comets"]
  const VENUES = [
    "Central Arena",
    "Riverside Hall",
    "North Gym",
    "Summit Center",
  ]
  const STATUSES = ["Draft", "Ready", "Needs review", "Conflict"]
  const pick = (list: string[], i: number) => list[i % list.length] ?? ""
  const two = (n: number) => String(n).padStart(2, "0")

  const SPECS: (GridColumnSpec & { textOf: (i: number) => string })[] = [
    {
      id: "firstName",
      label: "First Name",
      type: "text",
      width: 140,
      textOf: i => pick(FIRST, i),
    },
    {
      id: "lastName",
      label: "Last Name",
      type: "text",
      width: 140,
      textOf: i => pick(LAST, i),
    },
    {
      id: "email",
      label: "Email",
      type: "text",
      width: 240,
      textOf: i =>
        `${pick(FIRST, i)}.${pick(LAST, i)}${i}@example.com`.toLowerCase(),
    },
    {
      id: "homeTeam",
      label: "Home Team",
      type: "text",
      width: 140,
      textOf: i => pick(TEAMS, i),
    },
    {
      id: "awayTeam",
      label: "Away Team",
      type: "text",
      width: 140,
      textOf: i => pick(TEAMS, i + 3),
    },
    {
      id: "venue",
      label: "Venue",
      type: "text",
      width: 160,
      textOf: i => pick(VENUES, i),
    },
    {
      id: "date",
      label: "Date",
      type: "date",
      width: 150,
      textOf: i => `2026-${two(1 + (i % 12))}-${two(1 + (i % 28))}`,
    },
    {
      id: "fee",
      label: "Fee",
      type: "number",
      width: 110,
      textOf: i => String(25 + (i % 40)),
    },
    {
      id: "confirmed",
      label: "Confirmed",
      type: "checkbox",
      width: 140,
      textOf: i => String(i % 3 === 0),
    },
    {
      id: "status",
      label: "Status",
      type: "select",
      width: 160,
      options: STATUSES,
      textOf: i => pick(STATUSES, i),
    },
  ]

  // ---- Kinds of cell ----
  /** Whether a text is right for its kind of column. */
  const RULES: Record<
    string,
    (text: string, column: GridColumnSpec) => boolean
  > = {
    number: text => Number.isFinite(Number(text)),
    date: text => /^\d{4}-\d{2}-\d{2}$/.test(text),
    select: (text, { options }) => !!options?.includes(text),
  }

  function toCell(column: GridColumnSpec, raw: string): CellState<string> {
    const text = raw.trim()
    if (column.type === "checkbox") {
      const isTicked = ["true", "1", "yes"].includes(text.toLowerCase())
      return { raw: `${isTicked}`, value: `${isTicked}`, status: "valid" }
    }
    if (!text) return { raw, value: null, status: "empty" }
    const isValid = RULES[column.type]?.(text, column) ?? true
    return {
      raw,
      value: isValid ? text : null,
      status: isValid ? "valid" : "invalid",
    }
  }

  const usd = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  })
  const FORMATS: Record<string, (raw: string) => string> = {
    fee: raw => usd.format(Number(raw)),
  }

  const toOptions = (names: readonly string[] = []) =>
    names.map(name => ({ label: name, value: name }))

  // ---- The grid ----
  const makeRows = (count: number) =>
    Array.from({ length: count }, (_, i): GridRow => {
      const row: GridRow = { id: `row-${i}` }
      for (const spec of SPECS) row[spec.id] = toCell(spec, spec.textOf(i))
      return row
    })

  const gridColumns = useGridColumns({ initialColumns: SPECS })
  const grid = useDataGrid<GridRow>({
    columnIds: () => gridColumns.columnIds,
    createEmptyRow: id => ({ id }),
    initialRows: makeRows(500),
    maxRows: 1_000_000,
  })
  function resolveCell(columnId: string, raw: string) {
    const column = gridColumns.columns.find(({ id }) => id === columnId)
    return toCell(column ?? { id: columnId, label: "", type: "text" }, raw)
  }

  function select(rowId: string | undefined) {
    const [columnId] = gridColumns.columnIds
    if (rowId && columnId) grid.selectCell({ rowId, columnId })
  }

  // ---- The columns of the table ----
  const VARIANTS = {
    text: "text",
    number: "number",
    date: "date",
    checkbox: "boolean",
    select: "multiSelect",
  } as const

  const columns: DataTableColumns<GridRow> = $derived([
    {
      // This id turns on row selection.
      id: "select",
      size: 64,
      minSize: 64,
      maxSize: 64,
      enableSorting: false,
      enableHiding: false,
      enableResizing: false,
    },
    ...gridColumns.columns.map(({ id, label, type, width, options }) => ({
      id,
      accessorFn: (row: GridRow) =>
        (row[id] as CellState<string> | undefined)?.raw ?? "",
      header: label,
      size: width,
      cell: ({ row }: { row: DataTableRow<GridRow> }) =>
        renderSnippet(gridCell, { row, id, label, type, options }),
      meta: {
        label,
        variant:
          id === "homeTeam"
            ? VARIANTS.select
            : VARIANTS[type as keyof typeof VARIANTS],
        ...(id === "homeTeam"
          ? { options: toOptions(TEAMS) }
          : options && { options: toOptions(options) }),
      },
    })),
  ])

  const cellClass = (_row: GridRow, columnId: string) =>
    columnId === "select"
      ? "p-0 align-middle"
      : "border-r border-border p-0 align-middle last:border-r-0"

  /** A right-click on a header opens its menu. */
  function openColumnMenu(event: MouseEvent) {
    event.preventDefault()
    ;(event.currentTarget as HTMLElement)
      .querySelector<HTMLElement>("[data-slot=dropdown-menu-trigger]")
      ?.click()
  }

  let areShortcutsOpen = $state(false)

  // ---- Stress test ----
  const ROW_COUNTS = [500, 10_000, 100_000, 500_000, 1_000_000]
  const compact = new Intl.NumberFormat("en-US", { notation: "compact" })
  let buildMs = $state<number>()

  function regenerate(count: number) {
    const start = performance.now()
    const rows = makeRows(count)
    buildMs = Math.round(performance.now() - start)
    grid.updateRows(() => rows)
    select(rows[0]?.id)
  }
</script>

{#snippet gridCell({
  row,
  id,
  label,
  type,
  options,
}: GridColumnSpec & { row: DataTableRow<GridRow> })}
  <DataGridCell row={row.original} columnId={id}>
    {#if type === "select"}
      <GridSelectCell options={toOptions(options)} placeholder="Select…" />
    {:else if type === "number"}
      <GridNumberCell {resolveCell} placeholder={label} format={FORMATS[id]} />
    {:else if type === "date"}
      <GridDateCell placeholder={label} />
    {:else if type === "checkbox"}
      <GridCheckboxCell {label} />
    {:else}
      <GridTextCell {resolveCell} placeholder={label} />
    {/if}
  </DataGridCell>
{/snippet}

<DataTableRoot
  data={grid.rows}
  {columns}
  initialState={{ columnPinning: { start: ["select"], end: [] } }}
  bind:columnOrder={
    () => [...gridColumns.columnIds], ids => gridColumns.reorderColumns(ids)
  }
>
  {#snippet selectHeader({ table })}
    <Checkbox
      class="absolute top-1/2 left-1/2 ms-2 -translate-1/2"
      bind:checked={
        () => table.getIsAllRowsSelected(),
        checked => table.toggleAllRowsSelected(checked)
      }
      bind:indeterminate={
        () => table.getIsSomeRowsSelected() && !table.getIsAllRowsSelected(),
        () => {}
      }
      aria-label="Select all rows"
    />
  {/snippet}
  {#snippet selectCell({ row })}
    <GutterCell rowId={row.id} isSelected={row.getIsSelected()} />
  {/snippet}
  {#snippet header()}
    <div
      role="presentation"
      class="w-full min-w-0"
      oncontextmenu={openColumnMenu}
    >
      <DataTableColumnHeader>
        <SelectableTitle />
        <DataTableColumnActions>
          <DataTableColumnSortOptions />
          <DataTableColumnPinOptions />
          <DataTableColumnHideOptions />
          <GridColumnMenuOptions />
        </DataTableColumnActions>
      </DataTableColumnHeader>
    </div>
  {/snippet}

  <div class="flex flex-wrap items-center gap-2">
    <span class="text-sm text-muted-foreground">Stress test:</span>
    {#each ROW_COUNTS as count (count)}
      <Button
        type="button"
        size="sm"
        variant={count === grid.rows.length ? "default" : "outline"}
        onclick={() => regenerate(count)}
      >
        {compact.format(count)} rows
      </Button>
    {/each}
    {#if buildMs !== undefined}
      <span class="text-xs text-muted-foreground tabular-nums">
        built {grid.rows.length.toLocaleString("en-US")} rows in {buildMs}ms
      </span>
    {/if}
  </div>

  <DataGrid {grid} onRequestShortcuts={() => (areShortcutsOpen = true)}>
    <!-- Leave out what you do not need. -->
    <DataGridClipboard {resolveCell} />
    <DataGridFillHandle />
    <DataGridMove />
    <DataGridCrossHighlight />
    <DataGridRowReorder />
    <DataTableColumnResize />
    <DataGridColumns columns={gridColumns}>
      <div class="space-y-3">
        {#if toolbar}
          {@render toolbar()}
        {:else}
          <DataTableToolbarSection class="px-0">
            <DataTableSearchFilter placeholder="Search rows..." />
          </DataTableToolbarSection>
          <DataTableToolbarSection class="flex-wrap px-0">
            <DataTableFacetedFilter
              accessorKey="homeTeam"
              title="Home Team"
              options={toOptions(TEAMS)}
              multiple
            />
            <DataTableFacetedFilter
              accessorKey="status"
              title="Status"
              options={toOptions(STATUSES)}
              multiple
            />
            <DataTableSortMenu />
            <DataTableFilterMenu />
            <DataTableClearFilter />
          </DataTableToolbarSection>
        {/if}
        <DataGridToolbar class="justify-between gap-y-3">
          <DataGridToolbar>
            <DataGridUndo />
            <DataGridRedo />
            <DataGridAddRows count={5} />
            <DataGridAddColumnButton />
            <DataTableViewDndMenu class="ml-0" />
            <DataGridClearAll />
          </DataGridToolbar>
          <DataGridToolbar>
            <DataTableExportButton
              filename="grid-export"
              useHeaderLabels
              excludeColumns={["select"]}
            />
            <DataGridShortcutsButton bind:open={areShortcutsOpen} />
            <DataGridPasteHint />
          </DataGridToolbar>
        </DataGridToolbar>
        <div>
          <DataTable maxHeight={520}>
            <DataTableHeader />
            <DataTableVirtualizedBody
              estimateSize={37}
              fixedRowHeight
              {cellClass}
            >
              <DataTableRowContextMenuSlot>
                <GridRowMenu />
              </DataTableRowContextMenuSlot>
            </DataTableVirtualizedBody>
          </DataTable>

          <button
            type="button"
            class="flex w-full items-center gap-1.5 border border-t-0 border-border px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
            disabled={grid.rows.length >= grid.maxRows}
            onclick={() => select(grid.addRows(1)[0]?.id)}
          >
            <Plus class="size-4" />
            Add row
          </button>
        </div>
        <SelectedRowsBar />
        <DataGridStatusBar />
      </div>
    </DataGridColumns>
  </DataGrid>
  {@render children?.({ grid, columnCount: gridColumns.columnIds.length })}
</DataTableRoot>
