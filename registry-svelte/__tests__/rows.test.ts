import { fireEvent, render } from "@testing-library/svelte"
import type { ExpandedState, GroupingState } from "@tanstack/svelte-table"
import { tick } from "svelte"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import Expansion from "./fixtures/Expansion.svelte"
import RootApi from "./fixtures/RootApi.svelte"
import Groups from "./fixtures/Groups.svelte"
import MyGroup from "./fixtures/MyGroup.svelte"
import Openable from "./fixtures/Openable.svelte"
import Pick from "./fixtures/Pick.svelte"
import Table from "./fixtures/Table.svelte"
import Tree from "./fixtures/Tree.svelte"
import {
  captured,
  columns,
  firstCells,
  rootApi,
  people,
  rowOf,
  watchRows,
} from "./helpers"
import { box, rawBox } from "./state.svelte"

const rowsIn = (container: Element) => [
  ...container.querySelectorAll<HTMLElement>("tbody tr"),
]
const textOf = (element: Element) =>
  element.textContent!.replace(/\s+/g, " ").trim()

describe("row expansion", () => {
  it("shows the content under an open row, across every column", async () => {
    const expanded = box<ExpandedState>({})
    const { container, getAllByText } = render(Expansion, {
      data: people(3),
      expanded,
    })
    // The rule says the second row does not open.
    expect(getAllByText("open")).toHaveLength(2)

    await fireEvent.click(getAllByText("open")[1]!)
    expect(expanded.value).toEqual({ p2: true })
    const row = rowOf(container, "p2")
    expect(row.dataset.expanded).toBe("true")
    const content = row.nextElementSibling!
    expect(content.getAttribute("data-slot")).toBe("datatable-expanded-row")
    expect(content.querySelector("td")!.colSpan).toBe(3)
    expect(textOf(content)).toBe("About Person 02")

    expanded.value = {}
    await tick()
    expect(container.querySelector(".details")).toBeNull()
  })

  it.each([
    ["$state", box],
    ["$state.raw", rawBox],
  ])(
    "redraws the content when the data changes in place (%s)",
    async (_, makeBox) => {
      const data = makeBox(people(1))
      const { container } = render(Expansion, {
        get data() {
          return data.value
        },
        expanded: box<ExpandedState>({ p0: true }),
      })
      data.value[0]!.name = "Renamed"
      data.value = [...data.value]
      await tick()
      expect(textOf(container.querySelector(".details")!)).toBe("About Renamed")
    },
  )

  it("redraws only that row", async () => {
    const drawn: string[] = []
    const { getAllByText } = render(Expansion, {
      data: people(5),
      expanded: box<ExpandedState>({}),
      onDraw: id => drawn.push(id),
    })
    const updated = watchRows()
    drawn.length = 0
    await fireEvent.click(getAllByText("open")[0]!)
    expect(drawn).toEqual([])
    expect(updated()).toEqual(["p0"])
  })

  it("opens every row with only the expandedRow snippet", async () => {
    const { container } = render(Openable)
    expect(captured.table.getRow("p1").getCanExpand()).toBe(true)
    captured.table.toggleAllRowsExpanded(true)
    await tick()
    expect(rowsIn(container)).toHaveLength(4)
  })
})

it("a tree shows the sub-rows of open rows, and keeps the parents' own cells", async () => {
  const { container } = render(Tree)
  expect(firstCells(container)).toEqual(["* A", "* B"])
  captured.table.toggleAllRowsExpanded(true)
  await tick()
  expect(firstCells(container)).toEqual(["* A", "* A1", "* B"])
  // No `expandedRow`, so nothing extra under an open row.
  expect(rowsIn(container)).toHaveLength(3)
})

describe("grouping", () => {
  it("draws a group's row, and opens it by button or by row", async () => {
    const onRowClick = vi.fn()
    const { container, getByRole } = render(Groups, { onRowClick })
    const rows = () => rowsIn(container)
    expect(rows().map(row => row.dataset.rowType)).toEqual([
      "grouped",
      "grouped",
    ])
    expect(textOf(rows()[0]!)).toContain("EU")
    expect(textOf(rows()[0]!)).toContain("· 3 rows")
    expect(textOf(rows()[0]!)).toContain("sum 7")
    expect(textOf(rows()[1]!)).toMatch(/· 1 row(?!s\b)/)

    await fireEvent.click(getByRole("button", { name: "Expand the EU group" }))
    expect(rows()).toHaveLength(5)
    getByRole("button", { name: "Collapse the EU group" })
    await fireEvent.click(rows()[0]!.querySelector("td:last-child")!)
    expect(rows()).toHaveLength(2)
    expect(onRowClick).not.toHaveBeenCalled()

    await fireEvent.click(rows()[0]!)
    await fireEvent.click(rows()[1]!.querySelector("td")!)
    expect(onRowClick).toHaveBeenCalledOnce()
    expect(onRowClick.mock.calls[0]![0]).toMatchObject({ id: "1" })
  })

  it("draws a group's row from a snippet, and the built-in one for the rest", async () => {
    const { container, getByRole } = render(Groups, { draw: "snippet" })
    const [eu, us] = rowsIn(container)
    expect(textOf(us!.lastElementChild!)).toBe("sum 8")
    expect(textOf(eu!)).toBe("EU 3 false")
    await fireEvent.click(getByRole("button", { name: /^EU/ }))
    expect(textOf(eu!)).toBe("EU 3 true")
    expect(rowsIn(container)).toHaveLength(5)
  })

  it("counts the rows in sub-groups, not the sub-groups", () => {
    const { container } = render(Groups, {
      grouping: box<GroupingState>(["region", "city"]),
    })
    expect(textOf(rowsIn(container)[0]!)).toContain("· 3 rows")
  })

  it("draws your own component, which reads its group", async () => {
    const { container } = render(Groups, { draw: "component" })
    const text = () => rowsIn(container).map(textOf)
    expect(text()[0]).toBe("EU/3/false")
    expect(text()[1]).toContain("· 1 row")
    await fireEvent.click(rowsIn(container)[0]!)
    expect(text()[0]).toBe("EU/3/true")
  })

  it("says what is wrong outside a group row", () => {
    expect(() => render(MyGroup)).toThrow(
      /must be used inside <DataTableGroupedRows>/,
    )
  })

  it("groups in the cells when no group row is nested, and follows it when it comes", async () => {
    const { container, getAllByRole, rerender } = render(Groups, {
      draw: "cells",
    })
    await fireEvent.click(getAllByRole("button", { name: "Expand group" })[0]!)
    const text = rowsIn(container).map(row =>
      [...row.querySelectorAll("td")].map(textOf),
    )
    expect(text).toEqual([
      ["EU (3)", "", "sum 7"],
      ["", "Paris", "1"],
      ["", "Paris", "2"],
      ["", "Rome", "4"],
      ["US (1)", "", "sum 8"],
    ])
    await rerender({ draw: "row" })
    expect(textOf(rowsIn(container)[0]!)).toContain("· 3 rows")
    await rerender({ draw: "cells" })
    expect(textOf(rowsIn(container)[0]!)).toContain("(3)")
  })

  it("follows another grouping", async () => {
    const grouping = box<GroupingState>(["region"])
    const { container } = render(Groups, { grouping })
    grouping.value = ["city"]
    await tick()
    expect(
      rowsIn(container).map(row => textOf(row.querySelector("td")!)),
    ).toEqual(["Paris · 2 rows", "Rome · 1 row", "Reno · 1 row"])
    grouping.value = []
    await tick()
    expect(firstCells(container)).toEqual(["EU", "EU", "EU", "US"])
  })
})

describe("selection", () => {
  it("redraws no other row, with inline functions too", async () => {
    const drawn: string[] = []
    const { container, getByText } = render(Pick, {
      onDraw: id => drawn.push(id),
    })
    drawn.length = 0
    const updated = watchRows()
    await fireEvent.click(rowOf(container, "p2").querySelector("button")!)
    getByText("1 picked")
    expect(rowOf(container, "p2").dataset.state).toBe("selected")
    expect(drawn).toEqual([])
    expect(updated()).toEqual(["p2"])
  })

  it("follows a row rule that changes", async () => {
    const { container, rerender } = render(Pick, { onDraw: () => {} })
    const canPick = () =>
      [...container.querySelectorAll("button")].map(button => !button.disabled)
    expect(canPick()).toEqual([true, true, true, true, false])
    await rerender({ locked: "p0" })
    expect(canPick()).toEqual([false, true, true, true, true])
  })

  it("Shift selects a range in the order shown, without rows that cannot be", async () => {
    const onRowSelection = vi.fn()
    render(Table, {
      root: {
        data: people(5),
        columns,
        enableRowSelection: row => row.id !== "p2",
        initialState: { sorting: [{ id: "name", desc: true }] },
        onRowSelection,
      },
      Extra: RootApi,
    })
    const { toggleRowSelection } = rootApi
    const selected = () =>
      Object.keys(captured.table.atoms.rowSelection.get()).sort()
    // 4 3 2 1 0
    toggleRowSelection("p4", false)
    toggleRowSelection("p1", true)
    expect(selected()).toEqual(["p1", "p3", "p4"])
    await tick()
    expect(onRowSelection).toHaveBeenCalledTimes(1)
    toggleRowSelection("p4", false)
    toggleRowSelection("gone", true)
    expect(selected()).toEqual(["p1", "p3"])
  })
})

describe("flash and scroll", () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  const mountFlash = () => {
    const view = render(Table, {
      root: { data: people(3), columns },
      Extra: RootApi,
    })
    return { ...view, ...rootApi }
  }
  const flashed = (container: Element) =>
    [...container.querySelectorAll<HTMLElement>("[data-flash]")].map(
      cell => `${cell.closest("tr")!.dataset.rowId}.${cell.dataset.colId}`,
    )

  it("flashes rows and cells, then stops", async () => {
    const { container, flashRows, flashCells } = mountFlash()
    flashRows(["p0"])
    flashCells([{ rowId: "p2", columnId: "age" }], { durationMs: 100 })
    await tick()
    expect(flashed(container)).toEqual(["p0.name", "p0.age", "p2.age"])
    expect(
      container.querySelector<HTMLElement>("[data-flash]")!.style.animation,
    ).toContain("niko-row-flash")
    await vi.advanceTimersByTimeAsync(100)
    expect(flashed(container)).toEqual(["p0.name", "p0.age"])
    await vi.advanceTimersByTimeAsync(1300)
    expect(flashed(container)).toEqual([])
  })

  it("changes no other row", async () => {
    const { flashRows } = mountFlash()
    const updated = watchRows()
    flashRows(["p1"])
    await tick()
    expect(updated()).toEqual(["p1"])
  })

  it("keeps the full time of a newer flash, and its own copy of the list", async () => {
    const { container, flashRows } = mountFlash()
    const ids = ["p0", "p1"]
    flashRows(ids, { durationMs: 100 })
    ids.length = 0
    await vi.advanceTimersByTimeAsync(60)
    flashRows(["p0"], { durationMs: 100 })
    await vi.advanceTimersByTimeAsync(60)
    expect(flashed(container)).toEqual(["p0.name", "p0.age"])
    await vi.advanceTimersByTimeAsync(40)
    expect(flashed(container)).toEqual([])
  })

  it("leaves no timer behind", () => {
    const { flashRows, unmount } = mountFlash()
    flashRows(["p0"])
    const before = vi.getTimerCount()
    unmount()
    expect(vi.getTimerCount()).toBe(before - 1)
  })

  it("scrolls the first row there is into view, in its own table", () => {
    mountFlash()
    const { container, flashRows, scrollRowIntoView, registerRowScroller } =
      mountFlash()
    const scrolled: unknown[] = []
    const spy = vi
      .spyOn(Element.prototype, "scrollIntoView")
      .mockImplementation(function (this: Element, options) {
        scrolled.push([this, options])
      })
    flashRows(["gone", "p2"])
    scrollRowIntoView(1)
    flashRows(["p0"], { scrollIntoView: false })
    expect(scrolled).toEqual([
      [rowOf(container, "p2"), { block: "center" }],
      [rowOf(container, "p1"), { block: "nearest" }],
    ])

    // A body that does not draw every row brings its own way.
    const scroller = vi.fn()
    registerRowScroller(scroller)
    scrollRowIntoView(999, { align: "end" })
    expect(scroller).toHaveBeenCalledWith(999, { align: "end" })
    registerRowScroller(null)
    scrollRowIntoView(0)
    expect(scrolled).toHaveLength(3)
    spy.mockRestore()
  })
})
