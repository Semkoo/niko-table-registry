/**
 * `useTableValue` with new table state and with new data, which the table's
 * store does not report. Matters most in the `react-compiler` project.
 */
import { act, fireEvent, render, screen } from "@testing-library/react"
import * as React from "react"
import { expect, it } from "vitest"

import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableHeader } from "@/components/niko-table/core/data-table-structure"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import {
  useDataTable,
  useTableValue,
} from "@/components/niko-table/core/data-table-context"
import type {
  DataTableColumn,
  DataTableColumnDef,
} from "@/components/niko-table/types"

type Row = { price: number }
const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "price", header: "Price", enableColumnFilter: true },
]

/** Gets only the column, which stays the same object. */
const Price = React.memo(function Price({
  column,
}: {
  column: DataTableColumn<Row, unknown>
}) {
  const max = useTableValue(column, c => c.getFacetedMinMaxValues()?.[1])
  const sorted = useTableValue(column, c => c.getIsSorted())
  return (
    <button onClick={() => column.toggleSorting(false)}>
      {`max ${max}, sorted ${sorted}`}
    </button>
  )
})

function Prices() {
  const { table } = useDataTable<Row>()
  return <Price column={table.getColumn("price")!} />
}

const App = ({ data }: { data: Row[] }) => (
  <DataTableRoot data={data} columns={columns}>
    <Prices />
  </DataTableRoot>
)

it("follows new state and new data", () => {
  const { rerender } = render(<App data={[{ price: 1 }, { price: 5 }]} />)
  expect(screen.getByRole("button").textContent).toBe("max 5, sorted false")
  act(() => fireEvent.click(screen.getByRole("button")))
  expect(screen.getByRole("button").textContent).toBe("max 5, sorted asc")
  rerender(<App data={[{ price: 1 }, { price: 9 }]} />)
  expect(screen.getByRole("button").textContent).toBe("max 9, sorted asc")
})

/** The installation page's example: a definition's `table` never changes. */
const SelectAll = ({ column }: { column: DataTableColumn<Row, unknown> }) => {
  const isAllSelected = useTableValue(column, c =>
    c.table.getIsAllRowsSelected(),
  )
  return (
    <input
      type="checkbox"
      checked={isAllSelected}
      onChange={() => column.table.toggleAllRowsSelected(!isAllSelected)}
    />
  )
}
const selectColumns: DataTableColumnDef<Row>[] = [
  { id: "select", header: ({ column }) => <SelectAll column={column} /> },
]

it("follows the table through a column in a header", () => {
  render(
    <DataTableRoot data={[{ price: 1 }]} columns={selectColumns}>
      <DataTable>
        <DataTableHeader />
      </DataTable>
    </DataTableRoot>,
  )
  const box = screen.getByRole<HTMLInputElement>("checkbox")
  fireEvent.click(box)
  expect(box.checked).toBe(true)
  fireEvent.click(box)
  expect(box.checked).toBe(false)
})
