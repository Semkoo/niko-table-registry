/**
 * `data-cell` is `rowId:columnId`. An id with its own ":" must not break
 * the drag loop that reads it back, or a click loses the selection (#499).
 */
import { act, fireEvent, render } from "@testing-library/react"
import { afterEach, expect, test, vi } from "vitest"

import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTableBody } from "@/components/niko-table/core/data-table-structure"
import type { DataTableColumnDef } from "@/components/niko-table/types"
import { DataGrid } from "@/components/niko-table/grid/core/data-grid"
import { DataGridCell } from "@/components/niko-table/grid/core/data-grid-context"
import {
  useDataGrid,
  type UseDataGrid,
} from "@/components/niko-table/grid/hooks/use-data-grid"
import type { GridRow } from "@/components/niko-table/grid/types/grid-cell"

const initialRows: GridRow[] = [{ id: "order:1" }, { id: "order:2" }]
const columnIds = ["amount:usd"]
const columns: DataTableColumnDef<GridRow>[] = [
  {
    id: "amount:usd",
    accessorFn: () => "",
    header: "a",
    cell: ctx => (
      <DataGridCell row={ctx.row.original} columnId="amount:usd">
        {() => <button type="button">cell</button>}
      </DataGridCell>
    ),
  },
]

afterEach(() => {
  vi.useRealTimers()
  Reflect.deleteProperty(document, "elementFromPoint")
})

test("drag-selects cells whose row and column ids contain a colon", async () => {
  let grid!: UseDataGrid<GridRow>
  function Grid() {
    grid = useDataGrid<GridRow>({
      columnIds,
      createEmptyRow: id => ({ id }),
      initialRows,
    })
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

  vi.useFakeTimers()
  const { container } = render(<Grid />)
  const cell = (id: string) =>
    container.querySelector<HTMLElement>(`[data-cell="${id}:amount:usd"]`)!
  let under = cell("order:1")
  // jsdom has no layout: say which cell is under the pointer.
  document.elementFromPoint = () => under
  const frames = () =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(100)
    })

  fireEvent.mouseDown(under, { button: 0 })
  await frames()
  expect(grid.focusedCell).toEqual({ rowId: "order:1", columnId: "amount:usd" })

  under = cell("order:2")
  await frames()
  fireEvent.mouseUp(window)
  expect(grid.selectionAnchor?.rowId).toBe("order:1")
  expect(grid.focusedCell).toEqual({ rowId: "order:2", columnId: "amount:usd" })
})
