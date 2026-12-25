import { fireEvent, render } from "@testing-library/svelte"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { DataTableColumns } from "#lib/components/niko-table/types.js"
import Columns from "./fixtures/Columns.svelte"
import Headers from "./fixtures/Headers.svelte"
import OwnColumns from "./fixtures/OwnColumns.svelte"
import { cellsOf, columns, headsOf, people, type Person } from "./helpers"

afterEach(() => vi.restoreAllMocks())

describe("column snippets in the root", () => {
  it("draw a cell and a header by the column's id", () => {
    const { container } = render(Columns, {
      root: { data: people(2), columns },
    })
    expect(headsOf(container)).toEqual(["Name", "How old (age)"])
    expect(cellsOf(container, "age")).toEqual(["20 years", "27 years"])
    expect(cellsOf(container, "name")).toEqual(["Person 00", "Person 01"])
  })

  it("win over the column's own, and name a nested key as TanStack does", () => {
    const { container } = render(OwnColumns)
    expect(headsOf(container)).toEqual(["snippet", "City"])
    expect(cellsOf(container, "own")).toEqual(["snippet"])
    expect(cellsOf(container, "user_city")).toEqual(["Oslo!"])
  })

  it("`header` draws every header that is plain text, and no other", () => {
    const mixed: DataTableColumns<Person> = [
      { id: "mark", header: () => "own", cell: "x" },
      { header: "Group", columns: [{ accessorKey: "name" }] },
      { accessorKey: "age", header: "Age" },
    ]
    const { container } = render(Headers, {
      root: { data: people(1), columns: mixed },
    })
    expect(headsOf(container).filter(Boolean)).toEqual([
      "Group",
      "own",
      "[name]",
      "[age]",
    ])
  })

  it("follow state of the page, and redraw only their own cells", async () => {
    let draws = 0
    const { container, getByText } = render(Columns, {
      root: {
        data: people(2),
        columns: [
          { accessorKey: "name", cell: () => (draws++, "n") },
          { accessorKey: "age" },
        ],
      },
    })
    const before = draws
    await fireEvent.click(getByText("short"))
    expect(cellsOf(container, "age")).toEqual(["20 yrs", "27 yrs"])
    expect(draws).toBe(before)
  })

  it("say so when no column has their name", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    render(Columns, { root: { data: people(1), columns } })
    expect(warn).not.toHaveBeenCalled()
    render(Columns, {
      root: { data: people(1), columns: [{ accessorKey: "name" }] },
    })
    expect(warn.mock.calls.flat()).toEqual([
      expect.stringContaining('"ageCell"'),
      expect.stringContaining('"ageHeader"'),
    ])
  })
})
