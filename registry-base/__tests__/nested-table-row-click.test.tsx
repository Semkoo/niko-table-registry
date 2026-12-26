/** A click on a row of a table inside a row is not a click on the outer row. */
import { fireEvent, render, screen } from "@testing-library/react"
import * as React from "react"
import { expect, it, vi } from "vitest"

import { DataTableColumnDndProvider } from "@/components/niko-table/components/data-table-column-dnd"
import { DataTableRowDndProvider } from "@/components/niko-table/components/data-table-row-dnd"
import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableDndColumnBody } from "@/components/niko-table/core/data-table-column-dnd-structure"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTableDndBody } from "@/components/niko-table/core/data-table-row-dnd-structure"
import { DataTableBody } from "@/components/niko-table/core/data-table-structure"
import { DataTableVirtualizedDndColumnBody } from "@/components/niko-table/core/data-table-virtualized-column-dnd-structure"
import { DataTableVirtualizedDndBody } from "@/components/niko-table/core/data-table-virtualized-row-dnd-structure"
import { DataTableVirtualizedBody } from "@/components/niko-table/core/data-table-virtualized-structure"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; name: string }

// The same id in both tables, as with TanStack's default ids: "0", "1", …
const orders: Row[] = [{ id: "0", name: "Order" }]
const lines: Row[] = [{ id: "0", name: "Line" }]
const columnOrder = ["name"]
const noop = () => {}

const lineColumns: DataTableColumnDef<Row>[] = [
  { accessorKey: "name", header: "Line name" },
]
const onLineClick = vi.fn()
const orderColumns: DataTableColumnDef<Row>[] = [
  {
    accessorKey: "name",
    header: "Order name",
    cell: ({ row }) => (
      <>
        <span>{row.original.name}</span>
        <DataTableRoot data={lines} columns={lineColumns}>
          <DataTable>
            <DataTableBody<Row> onRowClick={onLineClick} />
          </DataTable>
        </DataTableRoot>
      </>
    ),
  },
]

it.each(
  Object.entries({
    DataTableBody,
    DataTableVirtualizedBody,
    DataTableDndBody,
    DataTableDndColumnBody,
    DataTableVirtualizedDndBody,
    DataTableVirtualizedDndColumnBody,
  }),
)("%s", (_name, body) => {
  const Body = body as React.ComponentType<{
    onRowClick: (row: Row) => void
  }>
  const onOrderClick = vi.fn()
  onLineClick.mockClear()
  render(
    <DataTableRoot data={orders} columns={orderColumns}>
      <DataTableRowDndProvider data={orders} onReorder={noop}>
        <DataTableColumnDndProvider
          columnOrder={columnOrder}
          onColumnOrderChange={noop}
        >
          <DataTable height={600}>
            <Body onRowClick={onOrderClick} />
          </DataTable>
        </DataTableColumnDndProvider>
      </DataTableRowDndProvider>
    </DataTableRoot>,
  )

  fireEvent.click(screen.getByText("Line"))
  expect(onLineClick).toHaveBeenCalledTimes(1)
  expect(onOrderClick).not.toHaveBeenCalled()

  fireEvent.click(screen.getByText("Order"))
  expect(onOrderClick).toHaveBeenCalledTimes(1)
  expect(onOrderClick.mock.calls[0]![0]).toBe(orders[0])
})
