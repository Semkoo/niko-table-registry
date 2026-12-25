import { fireEvent, render } from "@testing-library/svelte"
import userEvent from "@testing-library/user-event"
import { tick, type ComponentProps } from "svelte"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { DataTableColumns } from "#lib/components/niko-table/types.js"
import BodyRows from "./fixtures/BodyRows.svelte"
import Boundary from "./fixtures/Boundary.svelte"
import Everything from "./fixtures/Everything.svelte"
import LateBody from "./fixtures/LateBody.svelte"
import Nested from "./fixtures/Nested.svelte"
import Selection from "./fixtures/Selection.svelte"
import Table from "./fixtures/Table.svelte"
import Throws from "./fixtures/Throws.svelte"
import Toolbar from "./fixtures/Toolbar.svelte"
import {
  captured,
  cellsOf,
  columns,
  fakeLayout,
  firstCells,
  headsOf,
  people,
  type Person,
} from "./helpers"

const root = { data: people(3), columns }
const boxIn = (container: Element) =>
  container.querySelector<HTMLElement>('[data-slot="table-container"]')!

afterEach(() => vi.restoreAllMocks())

describe("DataTable", () => {
  it("is one scroll box the keyboard can reach", () => {
    const { container } = render(Table, {
      root,
      box: { class: "max-h-[300px] shadow" },
    })
    expect(
      container.querySelectorAll('[data-slot="table-container"]'),
    ).toHaveLength(1)
    const box = boxIn(container)
    expect(box.tabIndex).toBe(0)
    expect(box.style.maxHeight).toBe("300px")
    expect(box.className).toContain("shadow")
    expect(box.className).not.toContain("max-h-[300px]")
  })

  it("takes a number of pixels as its height", () => {
    const { container } = render(Table, { root, box: { height: 200 } })
    expect(boxIn(container).style.height).toBe("200px")
    expect(boxIn(container).style.maxHeight).toBe("200px")
  })
})

it.each([false, true])(
  "draws rows with the same id, as overlapping pages give (virtual: %s)",
  async isVirtual => {
    const [first, second] = people(2)
    const { container, rerender } = render(Everything, {
      data: [first!, second!, first!],
      isVirtual,
    })
    await tick()
    expect(firstCells(container)).toEqual([
      "Person 00",
      "Person 01",
      "Person 00",
    ])
    await rerender({ data: [first!, first!, second!, first!] })
    expect(firstCells(container)).toHaveLength(4)
  },
)

it("draws a column that is pinned twice once", () => {
  const { container } = render(Table, {
    root: {
      ...root,
      initialState: { columnPinning: { start: ["age", "age"], end: ["age"] } },
    },
  })
  expect(headsOf(container)).toEqual(["Age", "Name"])
  expect(container.querySelectorAll("tbody tr:first-child td")).toHaveLength(2)
})

it("DataTableHeader spans column groups", () => {
  const { getByText, container } = render(Table, {
    root: { ...root, columns: [{ id: "who", header: "Who", columns }] },
  })
  expect(getByText("Who").closest("th")!.getAttribute("colspan")).toBe("2")
  expect(container.querySelectorAll("col")).toHaveLength(2)
})

describe("DataTableBody", () => {
  it("gives a row and a cell a class of your own", () => {
    const { container } = render(Table, {
      root,
      body: {
        rowClass: row => `row-${row.id}`,
        cellClass: (_, columnId) => `cell-${columnId}`,
      },
    })
    const row = container.querySelector("tbody tr")!
    expect(row.className).toContain("row-p0")
    expect(row.querySelector("td")!.className).toContain("cell-name")
  })

  it("reports a row click but not one on a button in it, and a row looks clickable only then", async () => {
    const onRowClick = vi.fn()
    const { getByText, container, unmount } = render(Table, {
      root,
      body: { onRowClick },
    })
    const cell = getByText("Person 01")
    const button = document.createElement("button")
    cell.append(button)
    await fireEvent.click(button)
    expect(onRowClick).not.toHaveBeenCalled()
    await fireEvent.click(cell)
    expect(onRowClick).toHaveBeenCalledTimes(1)
    expect(onRowClick.mock.calls[0]![0]).toMatchObject({ id: "p1" })
    expect(container.querySelector("tbody tr")!.className).toContain(
      "cursor-pointer",
    )
    unmount()
    const plain = render(Table, { root })
    expect(plain.container.querySelector("tbody tr")!.className).not.toContain(
      "cursor-pointer",
    )
  })

  it.each([false, true])(
    "does not take a click on a row of a table inside it (virtual: %s)",
    async isVirtual => {
      fakeLayout()
      const onRowClick = vi.fn()
      const { findByText, getByText } = render(Nested, {
        onRowClick,
        isVirtual,
      })
      await fireEvent.click(await findByText("In a cell"))
      await fireEvent.click(getByText("In the open row"))
      expect(onRowClick).not.toHaveBeenCalled()
      await fireEvent.click(getByText("Person 00"))
      expect(onRowClick).toHaveBeenCalledTimes(1)
    },
  )

  it("reports scrolling and reaching the bottom", async () => {
    const onScroll = vi.fn()
    const onScrolledBottom = vi.fn()
    const { container } = render(Table, {
      root,
      box: { height: 100 },
      body: { onScroll, onScrolledBottom },
    })
    const box = boxIn(container)
    Object.defineProperty(box, "scrollHeight", { value: 2000 })
    box.scrollTop = 100
    await fireEvent.scroll(box)
    expect(onScroll).toHaveBeenCalledTimes(1)
    expect(onScrolledBottom).not.toHaveBeenCalled()
    box.scrollTop = 1400
    await fireEvent.scroll(box)
    expect(onScrolledBottom).toHaveBeenCalledTimes(1)
  })

  it("reports scrolling when it came after its table", async () => {
    const onScroll = vi.fn()
    const { container, rerender } = render(LateBody, { show: false, onScroll })
    await rerender({ show: true })
    await fireEvent.scroll(boxIn(container))
    expect(onScroll).toHaveBeenCalledOnce()
  })

  it("redraws only the cells that read what changed", async () => {
    const drawn: string[] = []
    const { container } = render(Selection, { onDraw: id => drawn.push(id) })
    expect(drawn).toHaveLength(3)
    drawn.length = 0
    captured.table.getRow("p1").toggleSelected()
    await tick()
    expect(cellsOf(container, "select")).toEqual(["off", "on", "off"])
    expect(drawn).toEqual([])
  })
})

describe("the other body rows", () => {
  it("show a skeleton while loading, then rows or the right message", async () => {
    const base: ComponentProps<typeof BodyRows>["root"] = {
      columns: columns as DataTableColumns<Person>,
      data: [],
    }
    const { container, queryByText, rerender } = render(BodyRows, {
      root: { ...base, isLoading: true },
    })
    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(4)
    expect(queryByText("Nothing yet")).toBeNull()

    await rerender({ root: base })
    expect(container.querySelector('[data-slot="skeleton"]')).toBeNull()
    expect(
      queryByText("Nothing yet")!.closest("td")!.getAttribute("colspan"),
    ).toBe("2")

    await rerender({ root: { ...base, data: people(2) } })
    expect(queryByText("Nothing yet")).toBeNull()

    await rerender({
      root: { ...base, data: people(2), globalFilter: "zzz" },
      more: true,
    })
    expect(queryByText("No matches")).toBeTruthy()
    expect(queryByText("Nothing yet")).toBeNull()
    expect(queryByText("Loading more…")).toBeTruthy()
  })

  it("DataTableLoading shows its text, or yours", () => {
    const { queryByText } = render(BodyRows, {
      root: { columns, data: [], isLoading: true },
      withLoading: true,
    })
    expect(queryByText("Loading...")).toBeTruthy()
    expect(queryByText("Hold on")).toBeTruthy()
  })
})

describe("DataTableErrorBoundary", () => {
  it.each([
    [false, "Try Again"],
    [true, "Mine: Boom"],
  ])("shows the error and recovers (own message: %s)", async (own, button) => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    let broken = true
    const onError = vi.fn()
    const { getByText, queryByText } = render(Boundary, {
      isBroken: () => broken,
      onError,
      withOwnMessage: own,
    })
    await tick()
    if (!own) {
      expect(getByText("Table Error")).toBeTruthy()
      expect(getByText("Boom")).toBeTruthy()
    }
    expect(onError).toHaveBeenCalledTimes(1)
    broken = false
    await userEvent.click(getByText(button))
    expect(getByText("Fine")).toBeTruthy()
    expect(queryByText(button)).toBeNull()
  })
})

it("DataTableErrorBoundary takes an effect's error, not a click's or a promise's", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  const onError = vi.fn()
  // Not a `vi.fn`: that would take the rejection itself.
  let save = (): Promise<void> => Promise.reject(new Error("500"))
  // Where the app hears of what nothing caught.
  const unhandled = vi.fn()
  process.on("unhandledRejection", unhandled)
  const thrown = vi.fn((event: ErrorEvent) => event.preventDefault())
  window.addEventListener("error", thrown)
  const { getByText, queryByText } = render(Throws, {
    save: () => save(),
    onError,
  })
  // A click that returns the failed request: nothing waits for it.
  await fireEvent.click(getByText("Save"))
  save = () => {
    throw new Error("In a click")
  }
  await fireEvent.click(getByText("Save"))
  await vi.waitFor(() => expect(unhandled).toHaveBeenCalledTimes(1))
  expect(thrown).toHaveBeenCalledTimes(1)
  expect(queryByText("Table Error")).toBeNull()
  expect(onError).not.toHaveBeenCalled()

  await fireEvent.click(getByText("Break"))
  await vi.waitFor(() => expect(getByText("Table Error")).toBeTruthy())
  expect(onError).toHaveBeenCalledOnce()
  process.off("unhandledRejection", unhandled)
  window.removeEventListener("error", thrown)
})

it("DataTableToolbarSection is a toolbar that takes classes and attributes", () => {
  const { getByRole } = render(Toolbar)
  const bar = getByRole("toolbar", { name: "Tools" })
  expect(bar.className).toContain("justify-between")
  expect(bar.getAttribute("aria-orientation")).toBe("horizontal")
})
