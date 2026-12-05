import { act, fireEvent, render } from "@testing-library/react"
import * as React from "react"
import { expect, test } from "vitest"

import { DataTable } from "../../../core/data-table"
import { DataTableRoot } from "../../../core/data-table-root"
import { DataTableBody } from "../../../core/data-table-structure"
import { FILTER_VARIANTS } from "../../../lib/constants"
import type { DataTableColumnDef } from "../../../types"
import type { CellEditorProps } from "../../cells/cell-props"
import { useDataGrid } from "../../hooks/use-data-grid"
import type { GridRow } from "../../types/grid-cell"
import { DataGrid } from "../data-grid"
import { DataGridCell } from "../data-grid-context"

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
