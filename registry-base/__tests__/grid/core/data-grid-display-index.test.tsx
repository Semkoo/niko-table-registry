/**
 * `displayIndexOf` gives a row's place in the order on screen. It tries the row
 * it found last first, so it must be right in any order of asking, and after
 * every change that moves rows: a sort, a filter, an edit, sub-rows.
 */
import { act, cleanup, render } from "@testing-library/react"
import { afterEach, expect, test } from "vitest"

import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import type { DataTableColumnDef } from "@/components/niko-table/types"
import { DataGrid } from "@/components/niko-table/grid/core/data-grid"
import { useDataGridContext } from "@/components/niko-table/grid/core/data-grid-context"
import { useDataGrid } from "@/components/niko-table/grid/hooks/use-data-grid"
import type { GridRow } from "@/components/niko-table/grid/types/grid-cell"

afterEach(cleanup)

const cell = (raw: string) => ({ raw, value: raw, status: "valid" as const })
const columns: DataTableColumnDef<GridRow>[] = [
  {
    id: "n",
    accessorFn: row => Number((row.n as { raw: string }).raw),
    header: "N",
  },
]
const initialRows: GridRow[] = Array.from({ length: 50 }, (_, i) => ({
  id: `r${i}`,
  // 7 and 50 share no factor: every value once, in a mixed order.
  n: cell(String((i * 7) % 50)),
}))

function setup(rows: GridRow[], subRowsOf?: (row: GridRow) => GridRow[]) {
  let grid!: ReturnType<typeof useDataGrid<GridRow>>
  let table!: ReturnType<typeof useDataTable<GridRow>>["table"]
  let indexOf!: (id: string) => number | undefined
  function Probe() {
    table = useDataTable<GridRow>().table
    indexOf = useDataGridContext<GridRow>().displayIndexOf
    return null
  }
  function Grid() {
    grid = useDataGrid<GridRow>({
      columnIds: ["n"],
      createEmptyRow: id => ({ id }),
      initialRows: rows,
    })
    return (
      <DataTableRoot
        data={grid.rows}
        columns={columns}
        getRowId={row => row.id}
        getSubRows={subRowsOf}
        config={{
          enableSorting: true,
          enableFilters: true,
          enableExpanding: !!subRowsOf,
        }}
      >
        <DataGrid grid={grid}>
          <Probe />
        </DataGrid>
      </DataTableRoot>
    )
  }
  render(<Grid />)
  /** Every displayed row is where the table draws it. */
  const expectRight = (count: number) => {
    const ids = table.getRowModel().rows.map(row => row.id)
    expect(ids).toHaveLength(count)
    expect(ids.map(id => indexOf(id))).toEqual(ids.map((_, i) => i))
    const upwards = ids.map((id, i) => [id, i] as const).reverse()
    for (const [id, i] of upwards) expect(indexOf(id)).toBe(i)
  }
  return {
    expectRight,
    indexOf: (id: string) => indexOf(id),
    grid: () => grid,
    table: () => table,
  }
}

test("follows a sort, and an edit made while sorted", () => {
  const { expectRight, grid, table, indexOf } = setup(initialRows)
  expectRight(50)
  act(() => table().getColumn("n")!.toggleSorting(true))
  expectRight(50)
  expect(indexOf("r0")).toBe(49)
  // Same order: only the row changes.
  act(() => grid().setCell("r0", "n", cell("-1")))
  expectRight(50)
  // The edit moves the row to the top.
  act(() => grid().setCell("r0", "n", cell("99")))
  expectRight(50)
  expect(indexOf("r0")).toBe(0)
})

test("finds rows whose source position is past a filtered list's length", () => {
  const { expectRight, table, indexOf } = setup(initialRows)
  act(() => table().setGlobalFilter("49"))
  expectRight(1)
  expect(indexOf(table().getRowModel().rows[0]!.id)).toBe(0)
  expect(indexOf("r0")).toBeUndefined() // filtered out
  expect(indexOf("gone")).toBeUndefined()
  act(() => table().setGlobalFilter(""))
  expectRight(50)
})

test("finds sub-rows, and parents whose sub-rows a sort moved", () => {
  const children = (row: GridRow) =>
    row.id.includes(".")
      ? []
      : [0, 1].map(i => ({ id: `${row.id}.${i}`, n: cell(String(i)) }))
  const { expectRight, table, indexOf } = setup(
    initialRows.slice(0, 3),
    children,
  )
  act(() => table().toggleAllRowsExpanded(true))
  expectRight(9)
  expect(indexOf("r1.1")).toBe(5)
  act(() => table().getColumn("n")!.toggleSorting(true))
  expectRight(9)
  act(() => table().toggleAllRowsExpanded(false))
  expectRight(3)
  expect(indexOf("r1.1")).toBeUndefined() // collapsed
})
