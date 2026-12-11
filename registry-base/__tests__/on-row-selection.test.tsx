/**
 * `onRowSelection` reports the selected rows' data: also when the caller
 * controls `rowSelection`, and for selected sub-rows.
 */
import * as React from "react"
import { act, render, screen } from "@testing-library/react"
import { expect, test, vi } from "vitest"

import type { RowSelectionState } from "@tanstack/react-table"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; name: string; children?: Row[] }
const data: Row[] = [
  { id: "a", name: "A", children: [{ id: "a1", name: "A1" }] },
  { id: "b", name: "B" },
]
type TreeRow = { name: string; children?: TreeRow[] }
const treeData: TreeRow[] = [
  { name: "A", children: [{ name: "A1" }] },
  { name: "B", children: [{ name: "B1" }] },
  { name: "C" },
]
const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name" },
]
const treeColumns: DataTableColumnDef<TreeRow>[] = [
  { accessorKey: "name", header: "Name" },
]

function SelectButton({ id }: { id: string }) {
  const { table } = useDataTable<Row>()
  return (
    <button onClick={() => table.getRow(id, true).toggleSelected(true)}>
      select {id}
    </button>
  )
}

test("fires with controlled rowSelection and finds sub-rows", () => {
  const onRowSelection = vi.fn()
  function Parent() {
    const [rowSelection, setRowSelection] = React.useState<RowSelectionState>(
      {},
    )
    return (
      <DataTableRoot
        data={data}
        columns={columns}
        getRowId={r => r.id}
        getSubRows={r => r.children}
        config={{ enableRowSelection: true }}
        state={{ rowSelection }}
        onRowSelectionChange={setRowSelection}
        onRowSelection={onRowSelection}
      >
        <SelectButton id="a1" />
      </DataTableRoot>
    )
  }
  render(<Parent />)
  expect(onRowSelection).not.toHaveBeenCalled()

  act(() => screen.getByText("select a1").click())
  expect(onRowSelection).toHaveBeenLastCalledWith([{ id: "a1", name: "A1" }])
})

test("fires in uncontrolled mode, not on mount", () => {
  const onRowSelection = vi.fn()
  render(
    <React.StrictMode>
      <DataTableRoot
        data={data}
        columns={columns}
        getRowId={r => r.id}
        config={{ enableRowSelection: true }}
        onRowSelection={onRowSelection}
      >
        <SelectButton id="b" />
      </DataTableRoot>
    </React.StrictMode>,
  )
  expect(onRowSelection).not.toHaveBeenCalled()
  act(() => screen.getByText("select b").click())
  expect(onRowSelection).toHaveBeenLastCalledWith([{ id: "b", name: "B" }])
})

test("a selected id no longer in data is skipped, not thrown on", () => {
  const onRowSelection = vi.fn()
  function Page() {
    const [rows, setRows] = React.useState(data)
    return (
      <>
        <button onClick={() => setRows([data[1]!])}>next page</button>
        <DataTableRoot
          data={rows}
          columns={columns}
          getRowId={r => r.id}
          config={{ enableRowSelection: true }}
          onRowSelection={onRowSelection}
        >
          <SelectButton id={rows.length === 2 ? "a" : "b"} />
        </DataTableRoot>
      </>
    )
  }
  render(<Page />)
  act(() => screen.getByText("select a").click())
  act(() => screen.getByText("next page").click())
  act(() => screen.getByText("select b").click())
  expect(onRowSelection).toHaveBeenLastCalledWith([{ id: "b", name: "B" }])
})

test("a new selection object with the same ids does not fire again", () => {
  const onRowSelection = vi.fn()
  function Parent() {
    const [ids, setIds] = React.useState<string[]>([])
    const [, rerender] = React.useReducer((n: number) => n + 1, 0)
    // Rebuilt on every render, as a caller deriving it from its own state does.
    const rowSelection: RowSelectionState = {}
    for (const id of ids) rowSelection[id] = true
    return (
      <>
        <button onClick={() => setIds(["b"])}>pick b</button>
        <button onClick={rerender}>rerender</button>
        <DataTableRoot
          data={data}
          columns={columns}
          getRowId={r => r.id}
          config={{ enableRowSelection: true }}
          state={{ rowSelection }}
          onRowSelection={onRowSelection}
        >
          <span />
        </DataTableRoot>
      </>
    )
  }
  render(<Parent />)
  act(() => screen.getByText("pick b").click())
  expect(onRowSelection).toHaveBeenCalledTimes(1)
  act(() => screen.getByText("rerender").click())
  expect(onRowSelection).toHaveBeenCalledTimes(1)
})

test("getRowId added after mount, with new data in the same render", () => {
  function RowIds() {
    const { table } = useDataTable<Row>()
    return (
      <p>
        {table
          .getRowModel()
          .rows.map(r => r.id)
          .join(",")}
      </p>
    )
  }
  function Parent({ byName }: { byName: boolean }) {
    return (
      <DataTableRoot
        data={byName ? [{ id: "c", name: "C" }] : data}
        columns={columns}
        getRowId={byName ? r => r.name : undefined}
      >
        <RowIds />
      </DataTableRoot>
    )
  }
  const { rerender } = render(<Parent byName={false} />)
  rerender(<Parent byName />)
  expect(screen.getByText("C")).toBeTruthy()
})

test("tree rows without id get parent-scoped fallback row ids", () => {
  function RowIds() {
    const { table } = useDataTable<TreeRow>()
    return (
      <p>
        {table
          .getCoreRowModel()
          .flatRows.map(r => r.id)
          .join(",")}
      </p>
    )
  }

  render(
    <DataTableRoot
      data={treeData}
      columns={treeColumns}
      getSubRows={r => r.children}
    >
      <RowIds />
    </DataTableRoot>,
  )

  expect(screen.getByText("0,0.0,1,1.0,2")).toBeTruthy()
})

test("selecting a tree sub-row without id only selects that row", () => {
  const onRowSelection = vi.fn()

  function SelectTreeRow({ id }: { id: string }) {
    const { table } = useDataTable<TreeRow>()
    return (
      <button onClick={() => table.getRow(id, true).toggleSelected(true)}>
        select {id}
      </button>
    )
  }

  function Parent() {
    const [rowSelection, setRowSelection] = React.useState<RowSelectionState>(
      {},
    )
    return (
      <DataTableRoot
        data={treeData}
        columns={treeColumns}
        getSubRows={r => r.children}
        config={{ enableRowSelection: true }}
        state={{ rowSelection }}
        onRowSelectionChange={setRowSelection}
        onRowSelection={onRowSelection}
      >
        <SelectTreeRow id="1.0" />
      </DataTableRoot>
    )
  }

  render(<Parent />)
  act(() => screen.getByText("select 1.0").click())
  expect(onRowSelection).toHaveBeenLastCalledWith([{ name: "B1" }])
})

test("half-controlled: state.rowSelection without onRowSelectionChange still selects (#469)", () => {
  const onRowSelection = vi.fn()
  function Parent() {
    const [selected, setSelected] = React.useState<Row[]>([])
    const rowSelection = React.useMemo<RowSelectionState>(
      () => Object.fromEntries(selected.map(r => [r.id, true] as const)),
      [selected],
    )
    return (
      <>
        <button onClick={() => setSelected([])}>clear</button>
        <DataTableRoot
          data={data}
          columns={columns}
          getRowId={r => r.id}
          config={{ enableRowSelection: true }}
          state={{ rowSelection }}
          onRowSelection={rows => {
            onRowSelection(rows)
            setSelected(rows)
          }}
        >
          <SelectButton id="a" />
          <SelectButton id="b" />
        </DataTableRoot>
      </>
    )
  }
  render(<Parent />)
  act(() => screen.getByText("select b").click())
  expect(onRowSelection).toHaveBeenLastCalledWith([{ id: "b", name: "B" }])
  act(() => screen.getByText("select a").click())
  expect(onRowSelection).toHaveBeenLastCalledWith([
    { id: "b", name: "B" },
    expect.objectContaining({ id: "a" }),
  ])
  // The caller clears its own state: the next click starts from that, not
  // from a stale internal copy that still holds a and b.
  act(() => screen.getByText("clear").click())
  act(() => screen.getByText("select b").click())
  expect(onRowSelection).toHaveBeenLastCalledWith([{ id: "b", name: "B" }])
})

test("half-controlled: two selection calls in one event both apply (#469)", () => {
  const onRowSelection = vi.fn()
  function SelectBoth() {
    const { table } = useDataTable<Row>()
    return (
      <button
        onClick={() => {
          table.getRow("a").toggleSelected(true)
          table.getRow("b").toggleSelected(true)
        }}
      >
        select both
      </button>
    )
  }
  function Parent() {
    const [selected, setSelected] = React.useState<Row[]>([])
    const rowSelection = React.useMemo<RowSelectionState>(
      () => Object.fromEntries(selected.map(r => [r.id, true] as const)),
      [selected],
    )
    return (
      <DataTableRoot
        data={data}
        columns={columns}
        getRowId={r => r.id}
        config={{ enableRowSelection: true }}
        state={{ rowSelection }}
        onRowSelection={rows => {
          onRowSelection(rows)
          setSelected(rows)
        }}
      >
        <SelectBoth />
      </DataTableRoot>
    )
  }
  render(<Parent />)
  act(() => screen.getByText("select both").click())
  expect(onRowSelection).toHaveBeenCalledTimes(1)
  expect(onRowSelection).toHaveBeenLastCalledWith([
    expect.objectContaining({ id: "a" }),
    { id: "b", name: "B" },
  ])
})

test("half-controlled: an inline empty selection does not undo a click", () => {
  const onRowSelection = vi.fn()
  function Parent() {
    const [, setCount] = React.useState(0)
    return (
      <DataTableRoot
        data={data}
        columns={columns}
        getRowId={r => r.id}
        config={{ enableRowSelection: true }}
        // A new `{}` every render, as an inline literal is.
        state={{ rowSelection: {} }}
        onRowSelection={rows => {
          onRowSelection(rows)
          setCount(rows.length)
        }}
      >
        <SelectButton id="b" />
      </DataTableRoot>
    )
  }
  render(<Parent />)
  act(() => screen.getByText("select b").click())
  expect(onRowSelection).toHaveBeenCalledTimes(1)
  expect(onRowSelection).toHaveBeenLastCalledWith([{ id: "b", name: "B" }])
})

test("dropping onRowSelectionChange keeps the selection it was given", () => {
  const onRowSelection = vi.fn()
  function Parent({
    rowSelection,
    withHandler,
  }: {
    rowSelection: RowSelectionState
    withHandler: boolean
  }) {
    return (
      <DataTableRoot
        data={data}
        columns={columns}
        getRowId={r => r.id}
        config={{ enableRowSelection: true }}
        state={{ rowSelection }}
        onRowSelectionChange={withHandler ? () => {} : undefined}
        onRowSelection={onRowSelection}
      >
        <SelectButton id="a" />
      </DataTableRoot>
    )
  }
  const picked: RowSelectionState = { b: true }
  const { rerender } = render(<Parent rowSelection={{}} withHandler />)
  rerender(<Parent rowSelection={picked} withHandler />)
  rerender(<Parent rowSelection={picked} withHandler={false} />)
  expect(onRowSelection).toHaveBeenLastCalledWith([{ id: "b", name: "B" }])
})

test("adding then removing onRowSelectionChange starts from the caller's value", () => {
  const onRowSelection = vi.fn()
  const empty: RowSelectionState = {}
  function Parent({ withHandler }: { withHandler: boolean }) {
    return (
      <DataTableRoot
        data={data}
        columns={columns}
        getRowId={r => r.id}
        config={{ enableRowSelection: true }}
        state={{ rowSelection: empty }}
        onRowSelectionChange={withHandler ? () => {} : undefined}
        onRowSelection={onRowSelection}
      >
        <SelectButton id="a" />
        <Selected />
      </DataTableRoot>
    )
  }
  function Selected() {
    const { table } = useDataTable<Row>()
    return (
      <p data-testid="selected">{JSON.stringify(table.state.rowSelection)}</p>
    )
  }
  const { rerender } = render(<Parent withHandler={false} />)
  // Half-controlled: the click lands in the table's copy; the caller ignores it.
  act(() => screen.getByText("select a").click())
  rerender(<Parent withHandler />)
  onRowSelection.mockClear()
  rerender(<Parent withHandler={false} />)
  expect(screen.getByTestId("selected").textContent).toBe("{}")
  expect(onRowSelection).not.toHaveBeenCalled()
})

test("half-controlled works with auto-config (a `select` column, no config)", () => {
  const onRowSelection = vi.fn()
  const withSelect: DataTableColumnDef<Row>[] = [
    { id: "select", header: "" },
    ...columns,
  ]
  function Parent() {
    const [selected, setSelected] = React.useState<Row[]>([])
    const rowSelection = React.useMemo<RowSelectionState>(
      () => Object.fromEntries(selected.map(r => [r.id, true] as const)),
      [selected],
    )
    return (
      <DataTableRoot
        data={data}
        columns={withSelect}
        getRowId={r => r.id}
        state={{ rowSelection }}
        onRowSelection={rows => {
          onRowSelection(rows)
          setSelected(rows)
        }}
      >
        <SelectButton id="b" />
      </DataTableRoot>
    )
  }
  render(<Parent />)
  act(() => screen.getByText("select b").click())
  expect(onRowSelection).toHaveBeenLastCalledWith([{ id: "b", name: "B" }])
})

test("dropping state.rowSelection and its handler together keeps the latest value", () => {
  const onRowSelection = vi.fn()
  function Selected() {
    const { table } = useDataTable<Row>()
    return (
      <p data-testid="selected">{JSON.stringify(table.state.rowSelection)}</p>
    )
  }
  function Parent({
    rowSelection,
    controlled,
  }: {
    rowSelection?: RowSelectionState
    controlled: boolean
  }) {
    return (
      <DataTableRoot
        data={data}
        columns={columns}
        getRowId={r => r.id}
        config={{ enableRowSelection: true }}
        state={controlled ? { rowSelection } : {}}
        onRowSelectionChange={controlled ? () => {} : undefined}
        onRowSelection={onRowSelection}
      >
        <Selected />
      </DataTableRoot>
    )
  }
  const picked: RowSelectionState = { b: true }
  const { rerender } = render(<Parent rowSelection={{}} controlled />)
  rerender(<Parent rowSelection={picked} controlled />)
  onRowSelection.mockClear()
  rerender(<Parent controlled={false} />)
  expect(screen.getByTestId("selected").textContent).toBe('{"b":true}')
  expect(onRowSelection).not.toHaveBeenCalled()
})

test("dropping only state.rowSelection keeps the latest value", () => {
  function Selected() {
    const { table } = useDataTable<Row>()
    return (
      <p data-testid="selected">{JSON.stringify(table.state.rowSelection)}</p>
    )
  }
  const onChange = () => {}
  function Parent({ rowSelection }: { rowSelection?: RowSelectionState }) {
    return (
      <DataTableRoot
        data={data}
        columns={columns}
        getRowId={r => r.id}
        config={{ enableRowSelection: true }}
        state={rowSelection ? { rowSelection } : {}}
        onRowSelectionChange={onChange}
      >
        <Selected />
      </DataTableRoot>
    )
  }
  const { rerender } = render(<Parent rowSelection={{}} />)
  rerender(<Parent rowSelection={{ b: true }} />)
  rerender(<Parent />)
  expect(screen.getByTestId("selected").textContent).toBe('{"b":true}')
})
