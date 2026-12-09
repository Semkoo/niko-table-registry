import { act, fireEvent, render } from "@testing-library/react"
import * as React from "react"
import { expect, test } from "vitest"

import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTableBody } from "@/components/niko-table/core/data-table-structure"
import type { DataTableColumnDef } from "@/components/niko-table/types"
import { GridTextCell } from "@/components/niko-table/grid/cells/grid-text-cell"
import { DataGrid } from "@/components/niko-table/grid/core/data-grid"
import { DataGridCell } from "@/components/niko-table/grid/core/data-grid-context"
import { useDataGrid } from "@/components/niko-table/grid/hooks/use-data-grid"
import type { GridRow } from "@/components/niko-table/grid/types/grid-cell"

const COLUMN_IDS = ["a", "b"] as const

const initialRows: GridRow[] = [
  {
    id: "r0",
    a: { raw: "a0", value: "a0", status: "valid" },
    b: { raw: "b0", value: "b0", status: "valid" },
  },
  {
    id: "r1",
    a: { raw: "a1", value: "a1", status: "valid" },
    b: { raw: "b1", value: "b1", status: "valid" },
  },
]

test("Tab and Shift+Tab while editing use grid tab navigation", () => {
  let focusedCell: { rowId: string; columnId: string } | null = null

  function Grid() {
    const grid = useDataGrid<GridRow>({
      columnIds: COLUMN_IDS,
      createEmptyRow: id => ({ id }),
      initialRows,
    })
    focusedCell = grid.focusedCell

    const columns = React.useMemo<DataTableColumnDef<GridRow>[]>(
      () =>
        COLUMN_IDS.map(id => ({
          id,
          accessorFn: (row: GridRow) => {
            const value = row[id]
            return typeof value === "object" && value != null ? value.raw : ""
          },
          header: id,
          cell: ctx => (
            <DataGridCell row={ctx.row.original} columnId={id}>
              {props => (
                <GridTextCell
                  {...props}
                  resolve={raw => ({ raw, value: raw, status: "valid" })}
                />
              )}
            </DataGridCell>
          ),
        })),
      [],
    )

    return (
      <DataTableRoot
        data={grid.rows}
        columns={columns}
        getRowId={row => row.id}
      >
        <DataGrid grid={grid}>
          <DataTable>
            <DataTableBody />
          </DataTable>
        </DataGrid>
      </DataTableRoot>
    )
  }

  const { container } = render(<Grid />)
  const cell = (id: string) =>
    container.querySelector(`[data-cell="${id}"]`) as HTMLElement

  act(() => {
    fireEvent.mouseDown(cell("r0:b"), { button: 0 })
    fireEvent.mouseUp(window)
  })
  expect(focusedCell).toEqual({ rowId: "r0", columnId: "b" })

  act(() => {
    fireEvent.doubleClick(cell("r0:b"))
  })

  const input = cell("r0:b").querySelector("input") as HTMLInputElement
  expect(input).not.toBeNull()

  act(() => {
    fireEvent.keyDown(input, { key: "Tab" })
  })

  expect(focusedCell).toEqual({ rowId: "r1", columnId: "a" })

  // Shift+Tab from the editor on the first row's first cell stays there.
  act(() => {
    fireEvent.mouseDown(cell("r0:a"), { button: 0 })
    fireEvent.mouseUp(window)
  })
  act(() => {
    fireEvent.doubleClick(cell("r0:a"))
  })
  const first = cell("r0:a").querySelector("input") as HTMLInputElement
  expect(first).not.toBeNull()
  act(() => {
    fireEvent.keyDown(first, { key: "Tab", shiftKey: true })
  })
  expect(focusedCell).toEqual({ rowId: "r0", columnId: "a" })
})
