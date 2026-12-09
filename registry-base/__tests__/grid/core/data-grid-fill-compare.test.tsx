/**
 * Fill and clear skip a cell that already holds the new cell. That check must
 * compare the whole cell: a cell with the same raw text and status can still
 * carry a different value or an error, and clearing it must drop them.
 */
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
    // Same raw and status as an empty cell, but a stale value and an error.
    a: { raw: "", value: "stale", status: "empty", error: "Required" },
    b: { raw: "", value: null, status: "empty" },
  },
]

test("clearing a cell drops a stale value and error under the same raw text", () => {
  let rows: GridRow[] = []

  function Grid() {
    const grid = useDataGrid<GridRow>({
      columnIds: COLUMN_IDS,
      createEmptyRow: id => ({ id }),
      initialRows,
      initialRowCount: 0,
    })
    rows = grid.rows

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
  const cell = container.querySelector('[data-cell="r0:a"]') as HTMLElement

  act(() => {
    fireEvent.mouseDown(cell, { button: 0 })
    fireEvent.mouseUp(window)
  })
  act(() => {
    fireEvent.keyDown(cell, { key: "Delete" })
  })

  expect(rows[0]!.a).toEqual({ raw: "", value: null, status: "empty" })
})
