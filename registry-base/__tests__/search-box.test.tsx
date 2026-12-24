/**
 * The search box shows a letter before the table searches for it: at 1,000,000
 * rows that takes half a second, and the letter waited for it. And a letter
 * typed while an earlier search arrives must not be lost.
 */
import * as React from "react"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, test, vi } from "vitest"

import { DataTableSearchFilter } from "@/components/niko-table/components/data-table-search-filter"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; name: string }
const data: Row[] = ["Ada", "Abe", "Bob"].map(name => ({ id: name, name }))
const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name" },
]

function Rows() {
  const { table } = useDataTable<Row>()
  const names = table.getRowModel().rows.map(row => row.original.name)
  return (
    <>
      <output data-testid="rows">{names.join()}</output>
      <button onClick={() => table.setGlobalFilter("bob")}>elsewhere</button>
    </>
  )
}

const renderBox = (
  props: React.ComponentProps<typeof DataTableSearchFilter> = {},
) =>
  render(
    <DataTableRoot data={data} columns={columns} getRowId={row => row.id}>
      <DataTableSearchFilter {...props} />
      <Rows />
    </DataTableRoot>,
  )

const box = () => screen.getByLabelText<HTMLInputElement>("Search table")
const rows = () => screen.getByTestId("rows").textContent
const type = (value: string) => fireEvent.change(box(), { target: { value } })
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))

beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

test("shows the letter first, then searches", () => {
  const onChange = vi.fn()
  renderBox({ onChange })
  type("a")
  expect(box().value).toBe("a")
  expect(rows()).toBe("Ada,Abe,Bob")
  wait(0)
  expect(rows()).toBe("Ada,Abe")
  expect(onChange.mock.calls).toEqual([["a"]])
})

test("searches once for letters typed before it could start", () => {
  const onChange = vi.fn()
  renderBox({ onChange })
  type("a")
  type("ab")
  wait(0)
  expect(rows()).toBe("Abe")
  expect(onChange.mock.calls).toEqual([["ab"]])
})

test("keeps a letter typed while the last search arrives", () => {
  renderBox({ debounceMs: 300 })
  type("a")
  act(() => {
    vi.advanceTimersByTime(300)
    type("ab")
  })
  expect(box().value).toBe("ab")
  wait(300)
  expect(rows()).toBe("Abe")
})

test("a search set elsewhere replaces one still waiting", () => {
  renderBox({ debounceMs: 300 })
  type("a")
  fireEvent.click(screen.getByText("elsewhere"))
  expect(box().value).toBe("bob")
  wait(300)
  expect(rows()).toBe("Bob")
})

test("Clear empties the table at once, whatever is waiting", () => {
  renderBox({ debounceMs: 300 })
  type("a")
  wait(300)
  type("ab")
  fireEvent.click(screen.getByLabelText("Clear search"))
  expect(box().value).toBe("")
  expect(rows()).toBe("Ada,Abe,Bob")
  wait(300)
  expect(rows()).toBe("Ada,Abe,Bob")
})

test("a controlled box follows its owner at once", () => {
  const onChange = vi.fn()
  renderBox({ value: "b", onChange })
  type("bo")
  expect(onChange.mock.calls).toEqual([["bo"]])
  expect(box().value).toBe("b")
  expect(rows()).toBe("Bob")
})

test("does nothing after it is gone", () => {
  const onChange = vi.fn()
  const { unmount } = renderBox({ onChange })
  type("a")
  unmount()
  wait(300)
  expect(onChange).not.toHaveBeenCalled()
})

test("drops a waiting search when its owner takes over", () => {
  const onChange = vi.fn()
  const table = (value?: string) => (
    <DataTableRoot data={data} columns={columns} getRowId={row => row.id}>
      <DataTableSearchFilter
        debounceMs={300}
        onChange={onChange}
        value={value}
      />
      <Rows />
    </DataTableRoot>
  )
  const { rerender } = render(table())
  type("a")
  rerender(table("b"))
  wait(300)
  expect(onChange).not.toHaveBeenCalled()
  expect(rows()).toBe("Ada,Abe,Bob")
})
