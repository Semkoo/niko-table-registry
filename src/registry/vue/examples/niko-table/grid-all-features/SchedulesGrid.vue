<script setup lang="ts">
import { computed, ref } from "vue"
import { Plus } from "@lucide/vue"
import DataTableClearFilter from "@/components/niko-table/components/DataTableClearFilter.vue"
import DataTableColumnActions from "@/components/niko-table/components/DataTableColumnActions.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnHideOptions from "@/components/niko-table/components/DataTableColumnHideOptions.vue"
import DataTableColumnPinOptions from "@/components/niko-table/components/DataTableColumnPinOptions.vue"
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
import DataTableColumnSortOptions from "@/components/niko-table/components/DataTableColumnSortOptions.vue"
import DataTableExportButton from "@/components/niko-table/components/DataTableExportButton.vue"
import DataTableFacetedFilter from "@/components/niko-table/components/DataTableFacetedFilter.vue"
import DataTableFilterMenu from "@/components/niko-table/components/DataTableFilterMenu.vue"
import DataTableRowContextMenuSlot from "@/components/niko-table/components/DataTableRowContextMenuSlot.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableSortMenu from "@/components/niko-table/components/DataTableSortMenu.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTableViewDndMenu from "@/components/niko-table/components/DataTableViewDndMenu.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import DataTableVirtualizedBody from "@/components/niko-table/core/DataTableVirtualizedBody.vue"
import GridCheckboxCell from "@/components/niko-table/grid/cells/GridCheckboxCell.vue"
import GridDateCell from "@/components/niko-table/grid/cells/GridDateCell.vue"
import GridNumberCell from "@/components/niko-table/grid/cells/GridNumberCell.vue"
import GridSelectCell from "@/components/niko-table/grid/cells/GridSelectCell.vue"
import GridTextCell from "@/components/niko-table/grid/cells/GridTextCell.vue"
import DataGridAddColumnButton from "@/components/niko-table/grid/components/DataGridAddColumnButton.vue"
import DataGridAddRows from "@/components/niko-table/grid/components/DataGridAddRows.vue"
import DataGridClearAll from "@/components/niko-table/grid/components/DataGridClearAll.vue"
import DataGridClipboard from "@/components/niko-table/grid/components/DataGridClipboard.vue"
import DataGridCrossHighlight from "@/components/niko-table/grid/components/DataGridCrossHighlight.vue"
import DataGridFillHandle from "@/components/niko-table/grid/components/DataGridFillHandle.vue"
import DataGridMove from "@/components/niko-table/grid/components/DataGridMove.vue"
import DataGridPasteHint from "@/components/niko-table/grid/components/DataGridPasteHint.vue"
import DataGridRedo from "@/components/niko-table/grid/components/DataGridRedo.vue"
import DataGridRowReorder from "@/components/niko-table/grid/components/DataGridRowReorder.vue"
import DataGridShortcutsButton from "@/components/niko-table/grid/components/DataGridShortcutsButton.vue"
import DataGridStatusBar from "@/components/niko-table/grid/components/DataGridStatusBar.vue"
import DataGridToolbar from "@/components/niko-table/grid/components/DataGridToolbar.vue"
import DataGridUndo from "@/components/niko-table/grid/components/DataGridUndo.vue"
import GridColumnMenuOptions from "@/components/niko-table/grid/components/GridColumnMenuOptions.vue"
import GridRowMenu from "@/components/niko-table/grid/components/GridRowMenu.vue"
import DataGrid from "@/components/niko-table/grid/core/DataGrid.vue"
import DataGridCell from "@/components/niko-table/grid/core/DataGridCell.vue"
import DataGridColumns from "@/components/niko-table/grid/core/DataGridColumns.vue"
import { useDataGrid } from "@/components/niko-table/grid/lib/use-data-grid"
import {
  useGridColumns,
  type GridColumnSpec,
} from "@/components/niko-table/grid/lib/use-grid-columns"
import type {
  CellState,
  GridRow,
} from "@/components/niko-table/grid/types/grid-cell"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import GutterCell from "./GutterCell.vue"
import SelectableTitle from "./SelectableTitle.vue"
import SelectedRowsBar from "./SelectedRowsBar.vue"

// ---- Sample data: the same each time, so the server and browser agree ----
const FIRST = ["Bailey", "Olivia", "Noah", "Mia", "Liam", "Emma", "Ava", "Kai"]
const LAST = ["Kohler", "Hansen", "Reilly", "Nolan", "Abbott", "Lynch"]
const TEAMS = ["Falcons", "Titans", "Rovers", "Wolves", "Hawks", "Comets"]
const VENUES = ["Central Arena", "Riverside Hall", "North Gym", "Summit Center"]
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
const RULES: Record<string, (text: string, column: GridColumnSpec) => boolean> =
  {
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

const columns = computed<DataTableColumns<GridRow>>(() => [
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
const openColumnMenu = (event: MouseEvent) =>
  (event.currentTarget as HTMLElement)
    .querySelector<HTMLElement>("[data-slot=dropdown-menu-trigger]")
    ?.click()

const areShortcutsOpen = ref(false)

// ---- Stress test ----
const ROW_COUNTS = [500, 10_000, 100_000, 500_000, 1_000_000]
const compact = new Intl.NumberFormat("en-US", { notation: "compact" })
const buildMs = ref<number>()

function regenerate(count: number) {
  const start = performance.now()
  const rows = makeRows(count)
  buildMs.value = Math.round(performance.now() - start)
  grid.updateRows(() => rows)
  select(rows[0]?.id)
}
</script>

<template>
  <DataTableRoot
    :data="grid.rows"
    :columns="columns"
    :column-order="gridColumns.columnIds"
    :initial-state="{ columnPinning: { start: ['select'], end: [] } }"
    @update:column-order="gridColumns.reorderColumns"
  >
    <template #select-header="{ table }">
      <Checkbox
        class="absolute top-1/2 left-1/2 ms-2 -translate-1/2"
        :model-value="
          table.getIsAllRowsSelected() ||
          (table.getIsSomeRowsSelected() && 'indeterminate')
        "
        aria-label="Select all rows"
        @update:model-value="table.toggleAllRowsSelected($event === true)"
      />
    </template>
    <template #select-cell="{ row }">
      <GutterCell :row-id="row.id" :is-selected="row.getIsSelected()" />
    </template>

    <template #header>
      <DataTableColumnHeader @contextmenu.prevent="openColumnMenu">
        <SelectableTitle />
        <DataTableColumnActions>
          <DataTableColumnSortOptions />
          <DataTableColumnPinOptions />
          <DataTableColumnHideOptions />
          <GridColumnMenuOptions />
        </DataTableColumnActions>
      </DataTableColumnHeader>
    </template>
    <template
      v-for="{ id, label, type, options } in gridColumns.columns"
      :key="id"
      #[`${id}-cell`]="{ row }"
    >
      <DataGridCell :row="row.original" :column-id="id">
        <GridSelectCell
          v-if="type === 'select'"
          :options="toOptions(options)"
          placeholder="Select…"
        />
        <GridNumberCell
          v-else-if="type === 'number'"
          :resolve-cell="resolveCell"
          :placeholder="label"
          :format="FORMATS[id]"
        />
        <GridDateCell v-else-if="type === 'date'" :placeholder="label" />
        <GridCheckboxCell v-else-if="type === 'checkbox'" :label="label" />
        <GridTextCell v-else :resolve-cell="resolveCell" :placeholder="label" />
      </DataGridCell>
    </template>

    <div class="flex flex-wrap items-center gap-2">
      <span class="text-sm text-muted-foreground">Stress test:</span>
      <Button
        v-for="count in ROW_COUNTS"
        :key="count"
        size="sm"
        :variant="count === grid.rows.length ? 'default' : 'outline'"
        @click="regenerate(count)"
      >
        {{ compact.format(count) }} rows
      </Button>
      <span
        v-if="buildMs !== undefined"
        class="text-xs text-muted-foreground tabular-nums"
      >
        built {{ grid.rows.length.toLocaleString("en-US") }} rows in
        {{ buildMs }}ms
      </span>
    </div>

    <DataGrid :grid="grid" @request-shortcuts="areShortcutsOpen = true">
      <!-- Leave out what you do not need. -->
      <DataGridClipboard :resolve-cell="resolveCell" />
      <DataGridFillHandle />
      <DataGridMove />
      <DataGridCrossHighlight />
      <DataGridRowReorder />
      <DataTableColumnResize />
      <DataGridColumns :columns="gridColumns">
        <div class="space-y-3">
          <!-- Search and filters. Pass your own, or keep these. -->
          <slot name="toolbar">
            <DataTableToolbarSection class="px-0">
              <DataTableSearchFilter placeholder="Search rows..." />
            </DataTableToolbarSection>
            <DataTableToolbarSection class="flex-wrap px-0">
              <DataTableFacetedFilter
                accessor-key="homeTeam"
                title="Home Team"
                :options="toOptions(TEAMS)"
                multiple
              />
              <DataTableFacetedFilter
                accessor-key="status"
                title="Status"
                :options="toOptions(STATUSES)"
                multiple
              />
              <DataTableSortMenu />
              <DataTableFilterMenu />
              <DataTableClearFilter />
            </DataTableToolbarSection>
          </slot>
          <DataGridToolbar class="justify-between gap-y-3">
            <DataGridToolbar>
              <DataGridUndo />
              <DataGridRedo />
              <DataGridAddRows :count="5" />
              <DataGridAddColumnButton />
              <DataTableViewDndMenu class="ml-0" />
              <DataGridClearAll />
            </DataGridToolbar>
            <DataGridToolbar>
              <DataTableExportButton
                filename="grid-export"
                use-header-labels
                :exclude-columns="['select']"
              />
              <DataGridShortcutsButton v-model:open="areShortcutsOpen" />
              <DataGridPasteHint />
            </DataGridToolbar>
          </DataGridToolbar>
          <div>
            <DataTable :max-height="520">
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
            <button
              type="button"
              class="flex w-full items-center gap-1.5 border border-t-0 border-border px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
              :disabled="grid.rows.length >= grid.maxRows"
              @click="select(grid.addRows(1)[0]?.id)"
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
    <slot :grid="grid" :column-count="gridColumns.columnIds.length" />
  </DataTableRoot>
</template>
