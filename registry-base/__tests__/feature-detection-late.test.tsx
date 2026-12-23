/**
 * Feature detection must see pieces that render after mount and pieces
 * wrapped in React.memo.
 */
import * as React from "react"
import { act, render, screen } from "@testing-library/react"
import { expect, test, vi } from "vitest"

import { DataTablePagination } from "@/components/niko-table/components/data-table-pagination"
import { DataTableSelectionBar } from "@/components/niko-table/components/data-table-selection-bar"
import { detectFeaturesFromChildren } from "@/components/niko-table/config/feature-detection"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; name: string }
const data: Row[] = Array.from({ length: 25 }, (_, i) => ({
  id: String(i),
  name: `R${i}`,
}))
const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name" },
]

function VisibleRows() {
  const { table } = useDataTable<Row>()
  return <output data-testid="count">{table.getRowModel().rows.length}</output>
}

test("a pager rendered after mount still paginates", () => {
  function Page() {
    const [loaded, setLoaded] = React.useState(false)
    return (
      <>
        <button onClick={() => setLoaded(true)}>load</button>
        <DataTableRoot data={data} columns={columns} getRowId={r => r.id}>
          {loaded && <DataTablePagination />}
          <VisibleRows />
        </DataTableRoot>
      </>
    )
  }
  render(<Page />)
  act(() => screen.getByText("load").click())
  expect(screen.getByTestId("count").textContent).toBe("10")
})

test("memo components are detected", () => {
  const found = detectFeaturesFromChildren(
    <DataTableSelectionBar selectedCount={0} onClear={() => {}} />,
  )
  expect(found.enableRowSelection).toBe(true)
})

test("a filter inside a component of your own says how to turn it on", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
  const table = (props: object) =>
    render(
      <DataTableRoot
        data={data}
        columns={columns}
        initialState={{ globalFilter: "R1" }}
        {...props}
      >
        <VisibleRows />
      </DataTableRoot>,
    ).unmount()
  table({ config: { enableFilters: true } })
  table({ config: { enableFilters: false } })
  table({ config: { manualFiltering: true } })
  table({ initialState: {} })
  expect(warn).not.toHaveBeenCalled()
  table({})
  expect(warn.mock.calls).toEqual([
    [expect.stringContaining("config={{ enableFilters: true }}")],
  ])
  warn.mockRestore()
})
