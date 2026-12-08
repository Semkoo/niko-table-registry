import { act, fireEvent, render } from "@testing-library/react"
import * as React from "react"
import { expect, test } from "vitest"

import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTableBody } from "@/components/niko-table/core/data-table-structure"
import { FILTER_VARIANTS } from "@/components/niko-table/lib/constants"
import type { DataTableColumnDef } from "@/components/niko-table/types"
import type { CellEditorProps } from "@/components/niko-table/grid/cells/cell-props"
import { DataGridClipboard } from "@/components/niko-table/grid/components/grid-clipboard"
import { DataGridFillHandle } from "@/components/niko-table/grid/components/grid-fill-handle"
import { DataGridMove } from "@/components/niko-table/grid/components/grid-move"
import { useDataGrid } from "@/components/niko-table/grid/hooks/use-data-grid"
import type { GridRow } from "@/components/niko-table/grid/types/grid-cell"
import { DataGrid } from "@/components/niko-table/grid/core/data-grid"
import { DataGridCell } from "@/components/niko-table/grid/core/data-grid-context"

const ROWS = 40
const COLUMN_IDS = ["name", "status"] as const

const initialRows: GridRow[] = Array.from({ length: ROWS }, (_, i) => ({
  id: `r${i}`,
  name: { raw: `n${i}`, value: `n${i}`, status: "valid" },
  status: { raw: i % 2 ? "Open" : "Done", value: null, status: "valid" },
}))

/**
 * Selection must cost O(1) renders, not O(rows): moving the active cell
 * re-renders only the two editors whose focus changed. The parent passes an
 * INLINE `getRowId`, as most callers do; that used to give the table a new
 * identity on every render, re-rendering every cell and re-walking every row
 * for the faceted options (~400ms per click at 500k rows).
 */
test("moving the selection re-renders only the changed cells", () => {
  let editors = 0

  function Grid() {
    const grid = useDataGrid<GridRow>({
      columnIds: COLUMN_IDS,
      createEmptyRow: id => ({ id }),
      initialRows,
    })
    const columns = React.useMemo<DataTableColumnDef<GridRow>[]>(
      () =>
        COLUMN_IDS.map(id => ({
          id,
          accessorFn: (row: GridRow) => {
            const v = row[id]
            return typeof v === "object" && v != null ? v.raw : ""
          },
          header: id,
          // A select column makes the table build faceted options from rows.
          meta: { label: id, variant: FILTER_VARIANTS.SELECT },
          cell: ctx => (
            <DataGridCell row={ctx.row.original} columnId={id}>
              {(p: CellEditorProps) => {
                editors++
                return <div tabIndex={p.isFocused ? 0 : -1}>{p.cell.raw}</div>
              }}
            </DataGridCell>
          ),
        })),
      [],
    )
    return (
      <DataTableRoot data={grid.rows} columns={columns} getRowId={r => r.id}>
        <DataGrid grid={grid}>
          <DataTable>
            <DataTableBody />
          </DataTable>
        </DataGrid>
      </DataTableRoot>
    )
  }

  const { container } = render(<Grid />)
  const cellEl = (id: string) =>
    container.querySelector(`[data-cell="${id}"]`) as HTMLElement

  const select = (id: string) => {
    editors = 0
    act(() => {
      fireEvent.mouseDown(cellEl(id), { button: 0 })
      fireEvent.mouseUp(window)
    })
  }

  select("r3:name")
  select("r10:status")
  // The old and the new active cell, nothing else.
  expect(editors).toBeLessThanOrEqual(2)

  // Arrow keys go through the same path.
  editors = 0
  act(() => {
    fireEvent.keyDown(cellEl("r10:status"), { key: "ArrowDown" })
  })
  expect(cellEl("r11:status").querySelector("[tabindex='0']")).not.toBeNull()
  expect(editors).toBeLessThanOrEqual(2)
})

/**
 * Feature handlers close over the selection. If the grid re-registered them on
 * every move, each click would commit twice: once for the move, once more for
 * the new feature payload.
 */
test("moving the selection commits once with clipboard, fill and move mounted", () => {
  let commits = 0

  function Grid() {
    const grid = useDataGrid<GridRow>({
      columnIds: COLUMN_IDS,
      createEmptyRow: id => ({ id }),
      initialRows,
    })
    const columns = React.useMemo<DataTableColumnDef<GridRow>[]>(
      () =>
        COLUMN_IDS.map(id => ({
          id,
          accessorKey: id,
          header: id,
          cell: ctx => (
            <DataGridCell row={ctx.row.original} columnId={id}>
              {(p: CellEditorProps) => <div>{p.cell.raw}</div>}
            </DataGridCell>
          ),
        })),
      [],
    )
    return (
      <DataTableRoot data={grid.rows} columns={columns} getRowId={r => r.id}>
        <DataGrid grid={grid}>
          <DataGridClipboard
            resolveCell={(_, raw) => ({ raw, value: raw, status: "valid" })}
          />
          <DataGridFillHandle />
          <DataGridMove />
          <DataTable>
            <DataTableBody />
          </DataTable>
        </DataGrid>
      </DataTableRoot>
    )
  }

  const { container } = render(
    <React.Profiler id="grid" onRender={() => commits++}>
      <Grid />
    </React.Profiler>,
  )
  const cellEl = (id: string) =>
    container.querySelector(`[data-cell="${id}"]`) as HTMLElement

  act(() => {
    fireEvent.mouseDown(cellEl("r3:name"), { button: 0 })
    fireEvent.mouseUp(window)
  })
  commits = 0
  act(() => {
    fireEvent.keyDown(cellEl("r3:name"), { key: "ArrowDown" })
  })
  expect(commits).toBe(1)
})

test("Delete on an already-empty selection does not create an undo step", () => {
  let latestGrid: ReturnType<typeof useDataGrid<GridRow>> | null = null

  function Grid() {
    const grid = useDataGrid<GridRow>({
      columnIds: ["name"],
      createEmptyRow: id => ({ id }),
      initialRows: [
        {
          id: "r1",
          name: { raw: "", value: null, status: "empty" },
        },
      ],
    })
    latestGrid = grid
    const columns = React.useMemo<DataTableColumnDef<GridRow>[]>(
      () => [
        {
          id: "name",
          accessorFn: (row: GridRow) => {
            const v = row.name
            return typeof v === "object" && v != null ? v.raw : ""
          },
          header: "name",
          cell: ctx => (
            <DataGridCell row={ctx.row.original} columnId="name">
              {(p: CellEditorProps) => <div tabIndex={p.isFocused ? 0 : -1} />}
            </DataGridCell>
          ),
        },
      ],
      [],
    )
    return (
      <DataTableRoot data={grid.rows} columns={columns} getRowId={r => r.id}>
        <DataGrid grid={grid}>
          <DataTable>
            <DataTableBody />
          </DataTable>
        </DataGrid>
      </DataTableRoot>
    )
  }

  const { container } = render(<Grid />)
  const cell = container.querySelector('[data-cell="r1:name"]') as HTMLElement

  act(() => {
    fireEvent.mouseDown(cell, { button: 0 })
    fireEvent.mouseUp(window)
  })

  expect(latestGrid).not.toBeNull()
  expect(latestGrid!.canUndo).toBe(false)
  const before = latestGrid!.rows[0]

  act(() => {
    fireEvent.keyDown(cell, { key: "Delete" })
  })

  expect(latestGrid!.canUndo).toBe(false)
  expect(latestGrid!.rows[0]).toBe(before)
})
