"use client"

/**
 * Niko Grid as the Performance page's benchmark runs it: the same rows and
 * columns as the table, every cell editable, with clipboard, fill and undo.
 */
import { DataTableColumnHeader } from "@/components/niko-table/components/data-table-column-header"
import { DataTableColumnSortMenu } from "@/components/niko-table/components/data-table-column-sort"
import { DataTableColumnTitle } from "@/components/niko-table/components/data-table-column-title"
import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import {
  DataTableVirtualizedBody,
  DataTableVirtualizedHeader,
} from "@/components/niko-table/core/data-table-virtualized-structure"
import type { CellEditorProps } from "@/components/niko-table/grid/cells/cell-props"
import { GridCheckboxCell } from "@/components/niko-table/grid/cells/grid-checkbox-cell"
import { GridDateCell } from "@/components/niko-table/grid/cells/grid-date-cell"
import { GridSelectCell } from "@/components/niko-table/grid/cells/grid-select-cell"
import {
  GridNumberCell,
  GridTextCell,
} from "@/components/niko-table/grid/cells/grid-text-cell"
import { DataGridClipboard } from "@/components/niko-table/grid/components/grid-clipboard"
import { DataGridFillHandle } from "@/components/niko-table/grid/components/grid-fill-handle"
import { DataGrid } from "@/components/niko-table/grid/core/data-grid"
import { DataGridCell } from "@/components/niko-table/grid/core/data-grid-context"
import { useDataGrid } from "@/components/niko-table/grid/hooks/use-data-grid"
import type {
  CellState,
  GridRow,
} from "@/components/niko-table/grid/types/grid-cell"
import {
  FILTER_VARIANTS,
  SYSTEM_COLUMN_IDS,
} from "@/components/niko-table/lib/constants"
import type { DataTableColumnDef } from "@/components/niko-table/types"
import { selectColumn } from "./benchmark/select-column"
import {
  BenchmarkTableCommands,
  BenchmarkTarget,
  BenchmarkToolbar,
  COLUMNS,
  FIRST_ROWS,
  ROW_HEIGHT,
  STATUSES,
  type BenchmarkColumn,
} from "./benchmark/shared"

const COLUMN_IDS = COLUMNS.map(column => column.id)
const STATUS_OPTIONS = STATUSES.map(value => ({ label: value, value }))
/** 200 rows of 5 columns: 1,000 cells. */
const PASTE_ROWS = 200
const PASTE_COLUMNS = ["name", "email", "team", "city", "age"]

const resolveCell = (_columnId: string, raw: string): CellState<string> => ({
  raw,
  value: raw || null,
  status: raw === "" ? "empty" : "valid",
})

const makeRows = (count: number) =>
  Array.from({ length: count }, (_, i) => {
    const row: GridRow = { id: `row-${i}` }
    for (const { id, value } of COLUMNS) row[id] = resolveCell(id, value(i))
    return row
  })

/** What a paste does: new cells in a block of rows, the rest untouched. */
const paste = (rows: GridRow[], text: string) =>
  rows.map((row, i) => {
    if (i >= PASTE_ROWS) return row
    const next = { ...row }
    for (const id of PASTE_COLUMNS)
      next[id] = resolveCell(id, id === "age" ? String(20 + i) : `${text} ${i}`)
    return next
  })

const createEmptyRow = (id: string): GridRow => ({ id })
const INITIAL_ROWS = makeRows(FIRST_ROWS)

const gridCellClassName = (_row: GridRow, columnId: string) =>
  columnId === SYSTEM_COLUMN_IDS.SELECT
    ? "align-middle"
    : "border-border border-r p-0 align-middle last:border-r-0"

/** The editor for a column's type. */
function CellByType({
  column,
  ...props
}: CellEditorProps & { column: BenchmarkColumn }) {
  const resolve = (raw: string) => resolveCell(column.id, raw)
  switch (column.type) {
    case "number":
      return <GridNumberCell {...props} resolve={resolve} />
    case "select":
      return (
        <GridSelectCell
          {...props}
          options={STATUS_OPTIONS}
          placeholder={column.label}
          displayLabel={props.cell.value ?? undefined}
        />
      )
    case "date":
      return <GridDateCell {...props} />
    case "checkbox":
      return <GridCheckboxCell {...props} aria-label={column.label} />
    default:
      return <GridTextCell {...props} resolve={resolve} />
  }
}

const columns: DataTableColumnDef<GridRow>[] = [
  selectColumn<GridRow>(),
  ...COLUMNS.map((column): DataTableColumnDef<GridRow> => ({
    id: column.id,
    size: column.size,
    accessorFn: row => {
      const cell = row[column.id]
      return typeof cell === "object" && cell != null ? cell.raw : ""
    },
    header: () => (
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
      </DataTableColumnHeader>
    ),
    meta: {
      label: column.label,
      variant:
        column.type === "select"
          ? FILTER_VARIANTS.MULTI_SELECT
          : column.type === "number"
            ? FILTER_VARIANTS.NUMBER
            : FILTER_VARIANTS.TEXT,
    },
    cell: ({ row }) => (
      <DataGridCell row={row.original} columnId={column.id}>
        {(props: CellEditorProps) => <CellByType column={column} {...props} />}
      </DataGridCell>
    ),
  })),
]

export function BenchmarkGrid() {
  const grid = useDataGrid<GridRow>({
    columnIds: COLUMN_IDS,
    createEmptyRow,
    maxRows: 1_000_000,
    initialRows: INITIAL_ROWS,
  })
  return (
    <DataTableRoot
      data={grid.rows}
      columns={columns}
      getRowId={row => row.id}
      // The filters sit in BenchmarkToolbar, where the table cannot see them.
      config={{ enableFilters: true }}
    >
      <DataGrid grid={grid} className="space-y-2 outline-none">
        <DataGridClipboard resolveCell={resolveCell} />
        <DataGridFillHandle />
        <BenchmarkTarget
          commands={{
            // Not an edit: loading rows leaves nothing to undo.
            rows: count => {
              const rows = makeRows(Number(count))
              grid.updateRows(() => rows, { history: false })
            },
            edit: text =>
              grid.setCell("row-0", "name", resolveCell("name", String(text))),
            paste: text => grid.updateRows(rows => paste(rows, String(text))),
            undo: grid.undo,
            redo: grid.redo,
          }}
        />
        <BenchmarkTableCommands />
        <BenchmarkToolbar />
        <DataTable height={420}>
          <DataTableVirtualizedHeader />
          <DataTableVirtualizedBody<GridRow>
            estimateSize={ROW_HEIGHT}
            fixedRowHeight
            getCellClassName={gridCellClassName}
          />
        </DataTable>
      </DataGrid>
    </DataTableRoot>
  )
}
