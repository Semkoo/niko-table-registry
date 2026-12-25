/**
 * Components in a cell or header that read a `row`, `column`, `cell` or `table`
 * straight away, without `useTableValue`. Matters most in the `react-compiler`
 * project.
 */
import { act, fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { DataTable } from "@/components/niko-table/core/data-table"
import {
  DataTableBody,
  DataTableHeader,
} from "@/components/niko-table/core/data-table-structure"
import {
  DataTableDndColumnBody,
  DataTableDndHeader,
} from "@/components/niko-table/core/data-table-column-dnd-structure"
import { DataTableDndBody } from "@/components/niko-table/core/data-table-row-dnd-structure"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { useColumnHeaderContext } from "@/components/niko-table/components/data-table-column-header"
import { DataTableColumnDndProvider } from "@/components/niko-table/components/data-table-column-dnd"
import { DataTableRowDndProvider } from "@/components/niko-table/components/data-table-row-dnd"
import { freshContext } from "@/components/niko-table/lib/render-cell-content"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; price: number }
type Context<TKey extends "cell" | "header"> = Parameters<
  Extract<DataTableColumnDef<Row>[TKey], (context: never) => unknown>
>[0]
type Cell = Context<"cell">
type Header = Context<"header">

const CellInfo = ({ row }: Pick<Cell, "row">) => (
  <button data-testid="row" onClick={() => row.toggleSelected()}>
    {`${row.getIsSelected()} ${row.getValue("price")}`}
  </button>
)
const CellLinks = ({ cell }: Pick<Cell, "cell">) => (
  <i data-testid="cell">{String(cell.row.getIsSelected())}</i>
)
const HeaderInfo = ({ column }: Pick<Header, "column">) => (
  <button data-testid="column" onClick={() => column.toggleSorting(false)}>
    {`${column.getIsSorted()} ${column.table.getIsAllRowsSelected()}`}
  </button>
)
const ContextInfo = () => {
  const { column } = useColumnHeaderContext<Row, unknown>(true)
  return <i data-testid="context">{String(column.getIsSorted())}</i>
}
const TableInfo = ({ table }: Pick<Header, "table">) => (
  <i data-testid="table">{String(table.getIsAllRowsSelected())}</i>
)

const columns: DataTableColumnDef<Row>[] = [
  {
    accessorKey: "price",
    header: ({ column, table }) => (
      <>
        <HeaderInfo column={column} />
        <TableInfo table={table} />
        <ContextInfo />
      </>
    ),
    cell: ({ row, cell }) => (
      <>
        <CellInfo row={row} />
        <CellLinks cell={cell} />
      </>
    ),
  },
]

const parts = {
  standard: () => (
    <DataTable>
      <DataTableHeader />
      <DataTableBody />
    </DataTable>
  ),
  "column drag": () => (
    <DataTableColumnDndProvider
      columnOrder={["price"]}
      onColumnOrderChange={() => {}}
    >
      <DataTable>
        <DataTableDndHeader />
        <DataTableDndColumnBody />
      </DataTable>
    </DataTableColumnDndProvider>
  ),
  "row drag": () => (
    <DataTableRowDndProvider
      data={[{ id: "a", price: 1 }]}
      onReorder={() => {}}
    >
      <DataTable>
        <DataTableHeader />
        <DataTableDndBody />
      </DataTable>
    </DataTableRowDndProvider>
  ),
}

const text = (id: string) => screen.getByTestId(id).textContent

describe.each(Object.entries(parts))("%s table", (_, Parts) => {
  it("shows new selection, sorting and data", () => {
    const table = (price: number) => (
      <DataTableRoot
        data={[{ id: "a", price }]}
        columns={columns}
        getRowId={row => row.id}
        config={{ enableRowSelection: true }}
      >
        <Parts />
      </DataTableRoot>
    )
    const { rerender } = render(table(1))
    expect(text("row")).toBe("false 1")

    fireEvent.click(screen.getByTestId("row"))
    expect(text("row")).toBe("true 1")
    expect(text("cell")).toBe("true")
    expect(text("column")).toBe("false true")
    expect(text("table")).toBe("true")

    fireEvent.click(screen.getByTestId("column"))
    expect(text("column")).toBe("asc true")
    expect(text("context")).toBe("asc")

    act(() => rerender(table(9)))
    expect(text("row")).toBe("true 9")
  })
})

it("passes reads and writes on to the real object", () => {
  const row: Record<string, unknown> = { id: "a", cache: 0 }
  const cell = { row }
  const context = freshContext({ row, cell, getValue: () => 1 })

  expect(context.row).not.toBe(row)
  expect(context.cell.row).toBe(context.row)
  expect({ ...context.row }).toEqual(row)
  // TanStack keeps its caches on the object: a stand-in must fill the same one.
  context.row.cache = 1
  expect(row.cache).toBe(1)
})

it("keeps shift-click range selection, which compares rows by identity", () => {
  const pick: DataTableColumnDef<Row>[] = [
    {
      id: "pick",
      cell: ({ row }) => (
        <input
          type="checkbox"
          aria-label={String(row.getDisplayIndex())}
          checked={row.getIsSelected()}
          onChange={row.getToggleSelectedHandler()}
        />
      ),
    },
  ]
  render(
    <DataTableRoot
      data={["a", "b", "c", "d"].map(id => ({ id, price: 1 }))}
      columns={pick}
      getRowId={row => row.id}
      config={{ enableRowSelection: true }}
    >
      <DataTable>
        <DataTableBody />
      </DataTable>
    </DataTableRoot>,
  )
  const boxes = screen.getAllByRole<HTMLInputElement>("checkbox")
  expect(boxes.map(box => box.getAttribute("aria-label"))).toEqual([
    "0",
    "1",
    "2",
    "3",
  ])
  fireEvent.click(boxes[0]!)
  fireEvent.click(boxes[3]!, { shiftKey: true })
  expect(boxes.map(box => box.checked)).toEqual([true, true, true, true])
})
