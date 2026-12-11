/**
 * A row the caller marks as not selectable (`enableRowSelection` as a
 * function) is never selected: not by its own toggle, not by select all,
 * not by a Shift-click range.
 */
import { act, render, screen } from "@testing-library/react"
import { expect, test, vi } from "vitest"

import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; name: string; locked: boolean }
const data: Row[] = [
  { id: "a", name: "A", locked: false },
  { id: "b", name: "B", locked: true },
  { id: "c", name: "C", locked: false },
]
const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name" },
]

function Controls() {
  const { table, toggleRowSelection } = useDataTable<Row>()
  return (
    <>
      <button onClick={() => table.getRow("b").toggleSelected(true)}>
        toggle b
      </button>
      <button onClick={() => table.toggleAllRowsSelected(true)}>all</button>
      <button onClick={() => table.resetRowSelection()}>reset</button>
      <button onClick={() => toggleRowSelection("a", false)}>click a</button>
      <button onClick={() => toggleRowSelection("c", true)}>
        shift-click c
      </button>
      <p data-testid="selected">
        {Object.keys(table.state.rowSelection).join(",")}
      </p>
      <p data-testid="can-select-b">
        {String(table.getRow("b").getCanSelect())}
      </p>
    </>
  )
}

// No `config.enableRowSelection` and no `select` column: the rule alone turns
// selection on.
function renderTable(onRowSelection: (rows: Row[]) => void) {
  render(
    <DataTableRoot
      data={data}
      columns={columns}
      getRowId={r => r.id}
      enableRowSelection={row => !row.original.locked}
      onRowSelection={onRowSelection}
    >
      <Controls />
    </DataTableRoot>,
  )
}

const ids = (rows: Row[]) => rows.map(r => r.id)

test("a locked row reports it cannot be selected", () => {
  renderTable(vi.fn())
  expect(screen.getByTestId("can-select-b").textContent).toBe("false")
})

test("toggling a locked row does nothing", () => {
  const onRowSelection = vi.fn()
  renderTable(onRowSelection)
  act(() => screen.getByText("toggle b").click())
  expect(onRowSelection).not.toHaveBeenCalled()
})

test("select all skips a locked row", () => {
  const onRowSelection = vi.fn()
  renderTable(onRowSelection)
  act(() => screen.getByText("all").click())
  expect(ids(onRowSelection.mock.lastCall![0])).toEqual(["a", "c"])
})

test("a Shift-click range skips a locked row", () => {
  const onRowSelection = vi.fn()
  renderTable(onRowSelection)
  act(() => screen.getByText("click a").click())
  act(() => screen.getByText("shift-click c").click())
  expect(ids(onRowSelection.mock.lastCall![0])).toEqual(["a", "c"])
})

test("config.enableRowSelection false still turns selection off", () => {
  render(
    <DataTableRoot
      data={data}
      columns={columns}
      getRowId={r => r.id}
      config={{ enableRowSelection: false }}
      enableRowSelection={row => !row.original.locked}
    >
      <Controls />
    </DataTableRoot>,
  )
  act(() => screen.getByText("all").click())
  expect(screen.getByTestId("can-select-b").textContent).toBe("false")
  expect(screen.getByTestId("selected").textContent).toBe("")
})
