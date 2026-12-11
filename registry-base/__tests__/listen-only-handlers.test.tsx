/**
 * A caller that passes an `on…Change` handler without its `state` slice only
 * listens: the table keeps changing its own state and tells the caller the
 * new value. Before, the handler replaced the table's own setter and the
 * feature froze.
 */
import { act, render, screen } from "@testing-library/react"
import { expect, test, vi } from "vitest"

import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; name: string }
const data: Row[] = [
  { id: "a", name: "A" },
  { id: "b", name: "B" },
  { id: "c", name: "C" },
]
const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name" },
]

function Controls() {
  const { table } = useDataTable<Row>()
  const state = table.state
  return (
    <>
      <button onClick={() => table.setSorting([{ id: "name", desc: true }])}>
        sort
      </button>
      <button onClick={() => table.setColumnVisibility({ name: false })}>
        hide
      </button>
      <button onClick={() => table.setColumnOrder(["name"])}>order</button>
      <button onClick={() => table.setExpanded({})}>collapse all</button>
      <button
        onClick={() => {
          table.setPageIndex(1)
          table.setPageSize(2)
        }}
      >
        page
      </button>
      <button onClick={() => table.getRow("b").toggleSelected(true)}>
        select
      </button>
      <p data-testid="sorting">{JSON.stringify(state.sorting)}</p>
      <p data-testid="visibility">{JSON.stringify(state.columnVisibility)}</p>
      <p data-testid="order">{JSON.stringify(state.columnOrder)}</p>
      <p data-testid="pagination">{JSON.stringify(state.pagination)}</p>
      <p data-testid="selection">{JSON.stringify(state.rowSelection)}</p>
    </>
  )
}

const text = (id: string) => screen.getByTestId(id).textContent

test("sorting moves and the listener gets the new value", () => {
  const onSortingChange = vi.fn()
  render(
    <DataTableRoot
      data={data}
      columns={columns}
      config={{ enableSorting: true }}
      onSortingChange={onSortingChange}
    >
      <Controls />
    </DataTableRoot>,
  )
  act(() => screen.getByText("sort").click())
  expect(text("sorting")).toBe('[{"id":"name","desc":true}]')
  expect(onSortingChange).toHaveBeenCalledTimes(1)
  expect(onSortingChange).toHaveBeenLastCalledWith([{ id: "name", desc: true }])
})

test("column visibility and order move", () => {
  const onColumnVisibilityChange = vi.fn()
  const onColumnOrderChange = vi.fn()
  render(
    <DataTableRoot
      data={data}
      columns={columns}
      onColumnVisibilityChange={onColumnVisibilityChange}
      onColumnOrderChange={onColumnOrderChange}
    >
      <Controls />
    </DataTableRoot>,
  )
  act(() => screen.getByText("hide").click())
  act(() => screen.getByText("order").click())
  expect(text("visibility")).toBe('{"name":false}')
  expect(text("order")).toBe('["name"]')
  expect(onColumnVisibilityChange).toHaveBeenLastCalledWith({ name: false })
  expect(onColumnOrderChange).toHaveBeenLastCalledWith(["name"])
})

test("two updates in one event both apply, and the listener gets one value", () => {
  const onPaginationChange = vi.fn()
  render(
    <DataTableRoot
      data={data}
      columns={columns}
      config={{ enablePagination: true }}
      onPaginationChange={onPaginationChange}
    >
      <Controls />
    </DataTableRoot>,
  )
  act(() => screen.getByText("page").click())
  expect(JSON.parse(text("pagination")!)).toMatchObject({ pageSize: 2 })
  expect(onPaginationChange).toHaveBeenCalledTimes(1)
  expect(onPaginationChange.mock.lastCall![0]).toMatchObject({ pageSize: 2 })
})

test("row selection moves with only onRowSelectionChange", () => {
  const onRowSelectionChange = vi.fn()
  render(
    <DataTableRoot
      data={data}
      columns={columns}
      getRowId={r => r.id}
      config={{ enableRowSelection: true }}
      onRowSelectionChange={onRowSelectionChange}
    >
      <Controls />
    </DataTableRoot>,
  )
  act(() => screen.getByText("select").click())
  expect(text("selection")).toBe('{"b":true}')
  expect(onRowSelectionChange).toHaveBeenLastCalledWith({ b: true })
})

test("state and handler together: the caller owns it, as before", () => {
  const onSortingChange = vi.fn()
  render(
    <DataTableRoot
      data={data}
      columns={columns}
      config={{ enableSorting: true }}
      state={{ sorting: [] }}
      onSortingChange={onSortingChange}
    >
      <Controls />
    </DataTableRoot>,
  )
  act(() => screen.getByText("sort").click())
  // The caller ignored the change, so the table keeps showing its value.
  expect(text("sorting")).toBe("[]")
  expect(onSortingChange).toHaveBeenCalledTimes(1)
})

test("works with auto-config (a `select` column, no config)", () => {
  const onRowSelectionChange = vi.fn()
  render(
    <DataTableRoot
      data={data}
      columns={[{ id: "select", header: "" }, ...columns]}
      getRowId={r => r.id}
      onRowSelectionChange={onRowSelectionChange}
    >
      <Controls />
    </DataTableRoot>,
  )
  act(() => screen.getByText("select").click())
  expect(text("selection")).toBe('{"b":true}')
  expect(onRowSelectionChange).toHaveBeenLastCalledWith({ b: true })
})

test("the same value again does not call the listener", () => {
  const onExpandedChange = vi.fn()
  render(
    <DataTableRoot
      data={data}
      columns={columns}
      onExpandedChange={onExpandedChange}
    >
      <Controls />
    </DataTableRoot>,
  )
  // TanStack hands expanded updates straight through (no no-op check of its
  // own): a new `{}` while nothing is expanded, as a reset on new data is.
  act(() => screen.getByText("collapse all").click())
  act(() => screen.getByText("collapse all").click())
  expect(onExpandedChange).not.toHaveBeenCalled()
})
