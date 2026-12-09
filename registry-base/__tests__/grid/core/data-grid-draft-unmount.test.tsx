import { act, fireEvent, render } from "@testing-library/react"
import * as React from "react"
import { afterEach, expect, test, vi } from "vitest"

import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTableBody } from "@/components/niko-table/core/data-table-structure"
import type { DataTableColumnDef } from "@/components/niko-table/types"
import { GridTextCell } from "@/components/niko-table/grid/cells/grid-text-cell"
import { DataGrid } from "@/components/niko-table/grid/core/data-grid"
import { DataGridCell } from "@/components/niko-table/grid/core/data-grid-context"
import { useDataGrid } from "@/components/niko-table/grid/hooks/use-data-grid"
import type { GridRow } from "@/components/niko-table/grid/types/grid-cell"

const COLUMN_IDS = ["a"] as const

const initialRows: GridRow[] = [
  { id: "r0", a: { raw: "", value: "", status: "valid" } },
  { id: "r1", a: { raw: "a1", value: "a1", status: "valid" } },
]

afterEach(() => {
  vi.restoreAllMocks()
})

// `away` unmounts r0's cell the way virtualization does when its row scrolls
// out of view: the row stays in the grid's model, focus and edit state live on.
function setup() {
  let grid!: ReturnType<typeof useDataGrid<GridRow>>
  let setAway!: (away: boolean) => void

  function Grid() {
    grid = useDataGrid<GridRow>({
      columnIds: COLUMN_IDS,
      createEmptyRow: id => ({ id }),
      initialRows,
    })
    const [away, _setAway] = React.useState(false)
    setAway = _setAway

    const columns = React.useMemo<DataTableColumnDef<GridRow>[]>(
      () =>
        COLUMN_IDS.map(id => ({
          id,
          accessorFn: (row: GridRow) => {
            const value = row[id]
            return typeof value === "object" && value != null ? value.raw : ""
          },
          header: id,
          cell: ctx =>
            away && ctx.row.id === "r0" ? null : (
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
      [away],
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
  const cell = () =>
    container.querySelector('[data-cell="r0:a"]') as HTMLElement

  // Select r0:a, type-to-edit "h", then keep typing to "hello".
  act(() => {
    fireEvent.mouseDown(cell(), { button: 0 })
    fireEvent.mouseUp(window)
  })
  act(() => {
    fireEvent.keyDown(cell(), { key: "h" })
  })
  const input = cell().querySelector("input") as HTMLInputElement
  expect(input.value).toBe("h")
  fireEvent.change(input, { target: { value: "hello" } })

  const scrollAway = async () => {
    // async act: the editor's unmount commit runs in a microtask.
    await act(async () => setAway(true))
    expect(cell()).toBeNull()
  }
  const scrollBack = async () => {
    await act(async () => setAway(false))
  }

  return { cell, input, grid: () => grid, scrollAway, scrollBack }
}

test("a typed draft survives its cell scrolling out of view and back", async () => {
  const { cell, grid, scrollAway, scrollBack } = setup()

  await scrollAway()
  await scrollBack()

  // Committed and closed, like a blur. The editor must not reopen seeded with
  // only the first keystroke ("h"), which a later blur would then commit.
  expect(grid().rows[0]?.a).toMatchObject({ raw: "hello" })
  expect(grid().editingCell).toBeNull()
  expect(cell().querySelector("input")).toBeNull()
  expect(cell().textContent).toBe("hello")
  // One undo entry, and undo brings back the old value.
  act(() => grid().undo())
  expect(grid().rows[0]?.a).toMatchObject({ raw: "" })
})

test("committing a scrolled-away draft does not scroll the grid back to it", async () => {
  const scrolled = vi
    .spyOn(Element.prototype, "scrollIntoView")
    .mockImplementation(() => {})
  const { grid, scrollAway } = setup()
  scrolled.mockClear()

  await scrollAway()

  expect(grid().rows[0]?.a).toMatchObject({ raw: "hello" })
  expect(scrolled).not.toHaveBeenCalled()
})

test("Escape still discards the draft before the cell scrolls away", async () => {
  const { cell, input, grid, scrollAway, scrollBack } = setup()

  act(() => {
    fireEvent.keyDown(input, { key: "Escape" })
  })
  await scrollAway()
  await scrollBack()

  expect(grid().rows[0]?.a).toMatchObject({ raw: "" })
  expect(grid().canUndo).toBe(false)
  expect(cell().querySelector("input")).toBeNull()
})
