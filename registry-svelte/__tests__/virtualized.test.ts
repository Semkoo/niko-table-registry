import { fireEvent, render } from "@testing-library/svelte"
import { tick, type ComponentProps } from "svelte"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { MAX_SCROLL_HEIGHT } from "#lib/components/niko-table/lib/scaled-scroll.js"
import type { DataTableColumns } from "#lib/components/niko-table/types.js"
import Kept from "./fixtures/Kept.svelte"
import Virtual from "./fixtures/Virtual.svelte"
import { captured, columns, people, textOf, type Person } from "./helpers"
import { rawBox } from "./state.svelte"

const ROW = 40
const VIEW = 400

// jsdom has no layout: the box is VIEW tall, a row ROW, and what is in the box
// is as tall as its spacers and rows.
let boxHeight = VIEW
let openHeight = ROW
let headerHeight = 0
type Observer = { targets: Set<Element>; notify: () => void }
const observers = new Set<Observer>()
const heightOf = (element: Element): number => {
  const spacer = element.querySelector<HTMLElement>("td[style*='height']")
  if (element.tagName === "THEAD") return headerHeight
  if (element.tagName === "TR") {
    if (spacer) return parseFloat(spacer.style.height)
    return element.matches("[data-slot=datatable-expanded-row]")
      ? openHeight
      : ROW
  }
  return [...element.querySelectorAll("tbody tr")].reduce(
    (sum, row) => sum + heightOf(row),
    0,
  )
}
const tops = new WeakMap<Element, number>()

beforeEach(() => {
  boxHeight = VIEW
  openHeight = ROW
  headerHeight = 0
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(
    function (this: HTMLElement) {
      return this.dataset.slot === "table-container" ? boxHeight : 0
    },
  )
  vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(
    function (this: Element) {
      return Math.max(headerHeight + heightOf(this), boxHeight)
    },
  )
  vi.spyOn(Element.prototype, "scrollTop", "get").mockImplementation(function (
    this: Element,
  ) {
    return tops.get(this) ?? 0
  })
  vi.spyOn(Element.prototype, "scrollTop", "set").mockImplementation(function (
    this: Element,
    top: number,
  ) {
    const max = this.scrollHeight - this.clientHeight
    tops.set(this, Math.max(0, Math.min(max, top)))
  })
  Element.prototype.scrollTo = function (this: Element, to?: unknown) {
    const before = this.scrollTop
    this.scrollTop = (to as ScrollToOptions).top ?? 0
    if (this.scrollTop !== before) this.dispatchEvent(new Event("scroll"))
  }
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      const isRow = ["TR", "THEAD"].includes(this.tagName)
      const height = isRow ? heightOf(this) : 0
      return { height, width: 0 } as DOMRect
    },
  )
  vi.stubGlobal(
    "ResizeObserver",
    class {
      own: Observer
      constructor(callback: ResizeObserverCallback) {
        this.own = {
          targets: new Set(),
          notify: () =>
            callback(
              [...this.own.targets].map(
                target => ({ target }) as unknown as ResizeObserverEntry,
              ),
              this as unknown as ResizeObserver,
            ),
        }
      }
      observe(target: Element) {
        this.own.targets.add(target)
        observers.add(this.own)
      }
      unobserve(target: Element) {
        this.own.targets.delete(target)
      }
      disconnect() {
        observers.delete(this.own)
      }
    },
  )
})
afterEach(() => {
  observers.clear()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

type Props = ComponentProps<typeof Virtual>

/** `root.data` may be a box, to change it later. */
async function mount({
  data,
  root,
  ...props
}: Omit<Props, "root"> & {
  data: Person[] | { value: Person[] }
  root?: Partial<Props["root"]>
}) {
  const { container, ...view } = render(Virtual, {
    get root() {
      return {
        columns,
        ...root,
        data: Array.isArray(data) ? data : data.value,
      }
    },
    ...props,
  })
  await tick()
  await tick()
  const box = container.querySelector<HTMLElement>(
    "[data-slot=table-container]",
  )!
  return {
    ...view,
    box,
    ids: () =>
      [...box.querySelectorAll<HTMLElement>("tbody tr[data-row-id]")].map(
        row => row.dataset.rowId!,
      ),
    async scroll(top: number) {
      box.scrollTop = top
      box.dispatchEvent(new Event("scroll"))
      await tick()
    },
  }
}

/** The first row below the top edge of the box. */
function firstInView(box: HTMLElement) {
  let y = -box.scrollTop
  for (const row of box.querySelectorAll<HTMLElement>("tbody tr")) {
    if (row.dataset.rowIndex && y >= 0)
      return { index: +row.dataset.rowIndex, y }
    y += heightOf(row)
  }
  return undefined
}

/** How far below the box a row ends, past the header that takes room above it. */
function outOfView(box: HTMLElement, id: string) {
  let end = headerHeight - box.scrollTop
  for (const row of box.querySelectorAll<HTMLElement>("tbody tr")) {
    end += heightOf(row)
    if (row.dataset.rowId === id) return end - VIEW
  }
  return Infinity
}

describe("DataTableVirtualizedBody", () => {
  it("draws the rows in view and a few more, and keeps the height", async () => {
    const { ids, box, scroll } = await mount({ data: people(1000) })
    // 10 in view, 10 more below.
    expect(ids().at(0)).toBe("p0")
    expect(ids().length).toBeLessThanOrEqual(21)
    expect(box.scrollHeight).toBe(1000 * ROW)

    // A jump draws what is in view first, and the rest once it is over.
    await scroll(500 * ROW)
    expect(ids().at(0)).toBe("p500")
    await scroll(500 * ROW)
    expect(ids().at(0)).toBe("p490")
    expect(ids()).toContain("p509")
    expect(ids().length).toBeLessThanOrEqual(31)
    expect(box.scrollHeight).toBe(1000 * ROW)
    expect(firstInView(box)).toEqual({ index: 500, y: 0 })
  })

  it("scrolling draws the rows that come into view, and no other", async () => {
    const drawn: string[] = []
    const { ids, scroll } = await mount({
      data: people(1000),
      root: {
        columns: [
          {
            accessorKey: "name",
            cell: ({ row }) => {
              drawn.push(row.id)
              return row.original.name
            },
          },
        ],
      },
    })
    await scroll(20 * ROW)
    const before = new Set(ids())
    const elements = new Map(
      [...document.querySelectorAll<HTMLElement>("tr[data-row-id]")].map(
        row => [row.dataset.rowId!, row],
      ),
    )
    drawn.length = 0
    await scroll(23 * ROW)
    const added = ids().filter(id => !before.has(id))
    expect(added).toHaveLength(3)
    expect(drawn.sort()).toEqual(added)
    for (const id of ids().filter(id => before.has(id))) {
      expect(document.querySelector(`tr[data-row-id=${id}]`)).toBe(
        elements.get(id),
      )
    }
  })

  it("goes by the rows' own height, unless they are all the same", async () => {
    const { box } = await mount({
      data: people(100),
      body: { estimateSize: 20 },
    })
    // The drawn ones are 40, the others still count as 20.
    expect(box.scrollHeight).toBeGreaterThan(100 * 20)
    const fixed = await mount({
      data: people(100),
      body: { estimateSize: 20, fixedRowHeight: true },
    })
    const spacer = fixed.box.querySelector<HTMLElement>("tbody td[style]")!
    expect(parseFloat(spacer.style.height)).toBe(
      (100 - fixed.ids().length) * 20,
    )
  })

  it("follows new rows, a shorter list and the empty state", async () => {
    const data = rawBox(people(1000))
    const { box, ids, scroll, getByText } = await mount({ data })
    await scroll(900 * ROW)
    data.value = people(5)
    await tick()
    await scroll(box.scrollTop)
    expect(ids()).toEqual(["p0", "p1", "p2", "p3", "p4"])
    data.value = []
    await tick()
    expect(getByText("Nothing here")).toBeTruthy()
  })

  it("shows the skeleton in place of the rows, with no gap above it", async () => {
    const { box, ids } = await mount({
      data: people(1000),
      root: { isLoading: true },
    })
    expect(ids()).toEqual([])
    expect(box.querySelectorAll("tbody tr")).toHaveLength(5)
  })

  it("opens a row, and counts what is in it, also when that grows", async () => {
    const { box, scroll } = await mount({ data: people(1000) })
    const height = box.scrollHeight
    captured.table.getRow("p2").toggleExpanded()
    await tick()
    await tick()
    const open = box.querySelector("[data-slot=datatable-expanded-row]")!
    expect(textOf(open)).toBe("About Person 02")
    expect(open.previousElementSibling!.getAttribute("data-row-id")).toBe("p2")
    expect(box.scrollHeight).toBe(height + ROW)

    // An image in it has come, say.
    openHeight = 5 * ROW
    for (const { targets, notify } of observers) if (targets.has(open)) notify()
    await tick()
    await scroll(60 * ROW)
    expect(box.contains(open)).toBe(false)
    expect(box.scrollHeight).toBe(height + 5 * ROW)

    // Closed again, while the box still scrolls.
    await scroll(0)
    captured.table.getRow("p2").toggleExpanded()
    await tick()
    await scroll(60 * ROW)
    expect(box.scrollHeight).toBe(height)
  })

  it("draws group rows, row classes and cell classes", async () => {
    const { box } = await mount({
      data: people(100).map((person, i) => ({ ...person, name: `N${i % 50}` })),
      root: {
        initialState: { grouping: ["name"], expanded: { "name:N0": true } },
      },
      body: {
        rowClass: row => (row.id === "p0" ? "is-first" : undefined),
        cellClass: (row, id) =>
          row.id === "p0" && id === "age" ? "is-age" : undefined,
      },
      isGrouped: true,
    })
    expect(
      box.querySelectorAll("[data-row-type=grouped]").length,
    ).toBeGreaterThan(10)
    expect(box.querySelector(".is-first")!.getAttribute("data-row-id")).toBe(
      "p0",
    )
    expect(box.querySelectorAll(".is-age")).toHaveLength(1)
  })

  it("clicks and right-clicks go to the row", async () => {
    const onRowClick = vi.fn()
    const { box, findByText } = await mount({
      data: people(1000),
      body: { onRowClick },
      hasMenu: true,
    })
    const cell = box.querySelector("tr[data-row-id=p3] td")!
    await fireEvent.click(cell)
    expect(onRowClick.mock.calls[0]![0].id).toBe("p3")
    await fireEvent.contextMenu(cell)
    expect(await findByText("Actions")).toBeTruthy()
  })

  it("scrolls to a row that is not drawn", async () => {
    const { ids } = await mount({ data: people(1000) })
    captured.context.scrollRowIntoView(700, { align: "center" })
    await tick()
    expect(ids()).toContain("p700")
    captured.context.flashRows(["p20"])
    await tick()
    await tick()
    expect(
      document.querySelectorAll("tr[data-row-id=p20] [data-flash]"),
    ).toHaveLength(2)
  })

  // Any write stops the scroll that Safari does itself for the End key.
  it("leaves the scroll alone while people scroll down past new rows", async () => {
    const { box, scroll } = await mount({
      data: people(1000),
      body: { estimateSize: ROW - 5 },
    })
    const scrollTo = vi.spyOn(box, "scrollTo")
    for (let i = 1; i < 10; i++) {
      await scroll(i * 760)
      observers.forEach(({ notify }) => notify())
    }
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it("draws rows in a body that comes later, and each time it comes back", async () => {
    const root = { columns, data: people(1000) }
    const { container, rerender } = render(Virtual, { root, hasBody: false })
    const count = () => container.querySelectorAll("tr[data-row-id]").length
    for (let i = 0; i < 3; i++) {
      expect(count()).toBe(0)
      await rerender({ root, hasBody: true })
      await tick()
      expect(count()).toBeGreaterThan(9)
      await rerender({ root, hasBody: false })
    }
  })

  it("keeps the row with the focus on the page, however far people scroll", async () => {
    const { box, ids, scroll } = await mount({ data: people(1000) })
    const row = box.querySelector<HTMLElement>("tr[data-row-id=p3]")!
    row.tabIndex = -1
    row.focus()
    for (const top of [300, 5000, 5300, 30000, 200, 0]) {
      await scroll(top)
      expect(document.activeElement).toBe(row)
      expect(box.scrollHeight).toBe(1000 * ROW)
    }
    await scroll(5000)
    row.blur()
    await tick()
    expect(ids()).not.toContain("p3")
  })

  it("keeps the row while the focus moves in it, or the window loses it", async () => {
    const { box, ids, scroll } = await mount({ data: people(1000) })
    const cell = box.querySelector("tr[data-row-id=p3] td")!
    cell.innerHTML = "<button></button><button></button>"
    const [first, second] = cell.querySelectorAll("button")
    first!.focus()
    await scroll(5000)
    // The focus is on its way: the browser's own Tab gives Svelte the time to
    // draw between the two events, `focus()` does not.
    const leave = async (relatedTarget: Element | null) => {
      await fireEvent.focusOut(first!, { relatedTarget })
      await tick()
    }
    await leave(second!)
    expect(ids()).toContain("p3")
    second!.focus()
    first!.focus()
    // Another window: the element stays the active one of this page.
    await leave(null)
    expect(ids()).toContain("p3")
    await leave(document.body)
    expect(ids()).not.toContain("p3")
  })

  it("keeps the row of a table that has the focus in open content", async () => {
    const { box, ids, scroll } = await mount({
      data: people(1000),
      root: { getRowCanExpand: () => true },
    })
    captured.table.getRow("p3").toggleExpanded()
    await tick()
    const open = box.querySelector("[data-slot=datatable-expanded-row] td")!
    open.innerHTML = `<table><tbody><tr></tr>
      <tr data-row-id="p7"><td><button></button></td></tr></tbody></table>`
    const button = open.querySelector("button")!
    button.focus()
    await scroll(5000)
    expect(document.activeElement).toBe(button)
    expect(ids()).toContain("p3")
    // Only the one in the open content.
    expect(ids().filter(id => id === "p7")).toHaveLength(1)
  })

  it("forgets the row with the focus once the data has it no more", async () => {
    // Firefox and Safari say nothing when what has the focus is removed.
    const stop = (event: Event) => event.stopImmediatePropagation()
    window.addEventListener("focusout", stop, true)
    try {
      const all = people(1000)
      const data = rawBox(all)
      const { box, ids, scroll } = await mount({ data })
      const row = box.querySelector<HTMLElement>("tr[data-row-id=p3]")!
      row.tabIndex = -1
      row.focus()
      await scroll(5000)
      data.value = all.slice(10)
      await tick()
      expect(ids()).not.toContain("p3")
      data.value = all
      await tick()
      expect(ids()).not.toContain("p3")
    } finally {
      window.removeEventListener("focusout", stop, true)
    }
  })

  it("End and Home go to the last and the first row, but not from a field", async () => {
    const { box, ids, scroll } = await mount({ data: people(1000) })
    const press = async (target: Element, init: KeyboardEventInit) => {
      const goesOn = await fireEvent.keyDown(target, init)
      await tick()
      return goesOn
    }
    await press(box, { key: "End" })
    expect(ids()).toContain("p999")
    expect(outOfView(box, "p999")).toBe(0)
    await press(box, { key: "Home" })
    expect(ids()).toContain("p0")
    expect(box.scrollTop).toBe(0)

    const add = (html: string) => {
      const cell = box.querySelector("tr[data-row-id=p2] td")!
      cell.innerHTML = html
      return cell.firstElementChild!
    }
    for (const html of [
      "<input>",
      "<textarea></textarea>",
      "<select></select>",
      "<div contenteditable></div>",
      '<button role="combobox"></button>',
      '<button role="radio"></button>',
      '<div role="slider" tabindex="0"></div>',
      '<div role="menuitem" tabindex="-1"></div>',
    ])
      expect(await press(add(html), { key: "End" }), html).toBe(true)
    for (const key of ["shiftKey", "altKey", "ctrlKey", "metaKey"])
      expect(await press(box, { key: "End", [key]: true }), key).toBe(true)
    expect(box.scrollTop).toBe(0)

    for (const html of [
      "<button></button>",
      '<a href="#x"></a>',
      '<button role="checkbox"></button>',
    ]) {
      expect(await press(add(html), { key: "End" }), html).toBe(false)
      await scroll(0)
    }
  })

  it("leaves End and Home alone when all rows are in view, or in a box of a row", async () => {
    const few = await mount({ data: people(3) })
    for (const key of ["End", "Home"])
      expect(await fireEvent.keyDown(few.box, { key }), key).toBe(true)

    const { box } = await mount({ data: people(1000) })
    const cell = box.querySelector("tr[data-row-id=p2] td")!
    cell.innerHTML = `<div style="overflow-y: auto"><button></button></div>`
    const press = () =>
      fireEvent.keyDown(cell.querySelector("button")!, { key: "End" })
    expect(await press()).toBe(true)
    expect(box.scrollTop).toBe(0)
    // One that does not scroll changes nothing.
    cell.querySelector("div")!.style.overflowY = "hidden"
    expect(await press()).toBe(false)
  })

  it("follows another estimate, for the rows nobody measured", async () => {
    const data = people(1000)
    const props = (estimateSize: number, fixedRowHeight: boolean) => ({
      root: { columns, data },
      body: { estimateSize, fixedRowHeight },
    })
    const { container, rerender } = render(Virtual, props(40, true))
    await tick()
    const box = container.querySelector("[data-slot=table-container]")!
    const drawn = () => box.querySelectorAll("tr[data-row-id]").length * ROW
    await rerender(props(60, true))
    await tick()
    // jsdom's rows are ROW tall whatever we say, the spacer is not.
    expect(box.scrollHeight - drawn()).toBe((1000 - drawn() / ROW) * 60)
    await rerender(props(50, false))
    await tick()
    await tick()
    expect(box.scrollHeight - drawn()).toBe((1000 - drawn() / ROW) * 50)
  })

  it("keeps what it measured with another estimate, also off the page", async () => {
    const data = people(1000)
    const props = (estimateSize: number) => ({
      root: { columns, data },
      body: { estimateSize },
    })
    const { container, rerender } = render(Virtual, props(60))
    await tick()
    await tick()
    const box = container.querySelector("[data-slot=table-container]")!
    // Rows the estimate still counts for: the height past ROW for each.
    const unmeasured = (estimate: number) =>
      (box.scrollHeight - 1000 * ROW) / (estimate - ROW)
    box.scrollTop = 20_000
    box.dispatchEvent(new Event("scroll"))
    await tick()
    await tick()
    const before = unmeasured(60)
    expect(before).toBeLessThan(
      1000 - box.querySelectorAll("tr[data-row-id]").length,
    )
    await rerender(props(50))
    await tick()
    // The list gets shorter, so one more can come into view.
    expect(unmeasured(50)).toBeLessThanOrEqual(before)
  })

  it("shows all of a row further down, for the header takes room too", async () => {
    headerHeight = 48
    const { box } = await mount({ data: people(1000) })
    captured.context.scrollRowIntoView(700)
    await tick()
    expect(outOfView(box, "p700")).toBe(0)
    // A second line of titles, say.
    headerHeight = 88
    captured.context.scrollRowIntoView(800)
    await tick()
    expect(outOfView(box, "p800")).toBe(0)
  })

  it("redraws one row when it is selected", async () => {
    const { box } = await mount({
      data: people(1000),
      root: { enableRowSelection: true, config: { enableRowSelection: true } },
    })
    const changed = new Set<string>()
    const observer = new MutationObserver(records => {
      for (const { target } of records)
        changed.add((target as HTMLElement).closest("tr")!.dataset.rowId!)
    })
    observer.observe(box, { subtree: true, attributes: true, childList: true })
    captured.table.getRow("p2").toggleSelected()
    await tick()
    await tick()
    observer.disconnect()
    expect([...changed]).toEqual(["p2"])
  })

  it("marks the columns and rows a grid has selected", async () => {
    const { box } = await mount({ data: people(100) })
    captured.context.activeCell = {
      columnIds: new Set(["age"]),
      rowRange: { min: 1, max: 2 },
    }
    await tick()
    expect(
      box.querySelector("[data-active-column]")!.getAttribute("data-col-id"),
    ).toBe("age")
    expect(
      [...box.querySelectorAll<HTMLElement>("[data-active-row]")].map(
        row => row.dataset.rowId,
      ),
    ).toEqual(["p1", "p2"])
  })
})

it("keeps a row that is out of view, with the gap before it", async () => {
  const options = {
    count: 100,
    estimateSize: 40,
    overscan: 1,
    isFixedHeight: true,
  }
  const { container, rerender } = render(Kept, { options })
  const drawn = () => JSON.parse(container.textContent!) as unknown
  const first = [
    { index: 0, gap: 0 },
    { index: 1, gap: 0 },
  ]
  expect(drawn()).toEqual({
    items: first,
    before: 0,
    after: 98 * 40,
    lastInView: 1,
  })
  await rerender({ options: { ...options, keep: [50, 70] } })
  expect(drawn()).toEqual({
    items: [...first, { index: 50, gap: 48 * 40 }, { index: 70, gap: 19 * 40 }],
    before: 0,
    after: 29 * 40,
    lastInView: 1,
  })
})

describe("column widths", () => {
  const widthOf = (box: HTMLElement) =>
    [...box.querySelectorAll<HTMLElement>("th")].map(th => th.style.width)

  it("stay as the first rows made them, until other columns show", async () => {
    const natural: Record<string, number> = { name: 300, age: 100 }
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(
      function (this: Element) {
        const id = (this as HTMLElement).dataset.colId!
        const width = this.tagName === "TABLE" ? 800 : (natural[id] ?? 0)
        return { width, height: ROW } as DOMRect
      },
    )
    const { box } = await mount({ data: people(1000) })
    const element = box.querySelector("table")!
    // They fill the table.
    expect(widthOf(box)).toEqual(["600px", "200px"])
    expect(element.style.tableLayout).toBe("fixed")

    captured.table.getColumn("age")!.toggleVisibility(false)
    await tick()
    await tick()
    expect(widthOf(box)).toEqual(["800px"])
  })

  it("are each column's own when one in the middle is pinned", async () => {
    const natural: Record<string, number> = { id: 100, name: 300, age: 50 }
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(
      function (this: Element) {
        const id = (this as HTMLElement).dataset.colId!
        const width = this.tagName === "TABLE" ? 550 : (natural[id] ?? 0)
        return { width, height: ROW } as DOMRect
      },
    )
    const { box } = await mount({
      data: people(1000),
      root: {
        columns: ["id", "age", "name"].map(id => ({ accessorKey: id })),
        initialState: { columnPinning: { start: ["age"], end: [] } },
      },
    })
    const widths = [...box.querySelectorAll<HTMLElement>("th")].map(th => [
      th.dataset.colId,
      th.style.width,
    ])
    expect(widths).toEqual([
      ["age", "150px"],
      ["id", "100px"],
      ["name", "300px"],
    ])
  })

  it("are the column's own when columns can be resized", async () => {
    const { box } = await mount({
      data: people(1000),
      root: {
        columns: [
          { accessorKey: "name", header: "Name" },
          { accessorKey: "age", header: "Age", size: 90 },
        ],
      },
      needs: { enableColumnResizing: true },
    })
    expect(widthOf(box)).toEqual(["", "90px"])
  })
})

describe("onNearEnd", () => {
  it("comes once for each length, when the last rows are near", async () => {
    const onNearEnd = vi.fn()
    const data = rawBox(people(100))
    const { scroll } = await mount({
      data,
      body: { prefetchThreshold: 5, onNearEnd },
    })
    expect(onNearEnd).not.toHaveBeenCalled()
    await scroll(80 * ROW)
    await scroll(80 * ROW)
    expect(onNearEnd).toHaveBeenCalledTimes(1)
    await scroll(81 * ROW)
    expect(onNearEnd).toHaveBeenCalledTimes(1)
    data.value = people(102)
    await tick()
    expect(onNearEnd).toHaveBeenCalledTimes(2)
    data.value = people(300)
    await tick()
    expect(onNearEnd).toHaveBeenCalledTimes(2)
    await scroll(290 * ROW)
    await scroll(290 * ROW)
    expect(onNearEnd).toHaveBeenCalledTimes(3)
  })

  it("does not ask when other rows start at the top", async () => {
    const onNearEnd = vi.fn()
    const data = rawBox(people(200))
    const { box, scroll } = await mount({
      data,
      body: { prefetchThreshold: 5, onNearEnd },
    })
    await scroll(150 * ROW)
    expect(onNearEnd).not.toHaveBeenCalled()
    // As after a filter: a shorter list, and the scroll event comes later.
    data.value = people(100)
    box.scrollTop = 0
    await tick()
    expect(onNearEnd).not.toHaveBeenCalled()
  })

  it("waits for a hidden box to be shown", async () => {
    boxHeight = 0
    const onNearEnd = vi.fn()
    await mount({ data: people(10), body: { onNearEnd } })
    expect(onNearEnd).not.toHaveBeenCalled()
    boxHeight = VIEW
    for (const { notify } of observers) notify()
    await tick()
    expect(onNearEnd).toHaveBeenCalledTimes(1)
  })
})

describe("a list taller than the browser allows", () => {
  const COUNT = 1_000_000
  // One person many times: a million different ones take a while.
  const [person] = people(1)
  const data = Array.from({ length: COUNT }, () => person!)
  const million = {
    root: {
      columns: [{ accessorKey: "id" }] satisfies DataTableColumns<Person>,
      getRowId: (_: Person, index: number) => `p${index}`,
    },
    body: { fixedRowHeight: true },
  }
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(300)
    await tick()
  }

  it("reaches the first and the last row, and all between", async () => {
    const { box, ids, scroll } = await mount({ ...million, data })
    expect(box.scrollHeight).toBe(MAX_SCROLL_HEIGHT)
    const max = box.scrollHeight - VIEW
    await scroll(max)
    expect(ids().at(-1)).toBe(`p${COUNT - 1}`)
    expect(box.scrollHeight).toBe(MAX_SCROLL_HEIGHT)
    await scroll(max / 2)
    const middle = firstInView(box)!.index
    expect(Math.abs(middle - COUNT / 2)).toBeLessThan(20)
    await scroll(0)
    expect(ids().at(0)).toBe("p0")
  })

  it("moves the rows as far as the wheel, also after it stops", async () => {
    vi.useFakeTimers()
    const { box, scroll } = await mount({ ...million, data })
    await scroll(5_000_000)
    await settle()
    const placeOf = () => {
      const { index, y } = firstInView(box)!
      return index * ROW - y
    }
    const start = placeOf()
    for (let i = 1; i <= 20; i++) await scroll(box.scrollTop + 120)
    // jsdom rounds a long height to six digits, so up to 5px off.
    const isAt = (place: number) =>
      expect(Math.abs(placeOf() - place)).toBeLessThanOrEqual(10)
    isAt(start + 20 * 120)
    const top = box.scrollTop
    await settle()
    // The thumb went to where these rows belong. The rows stayed.
    expect(box.scrollTop).not.toBe(top)
    isAt(start + 20 * 120)
  })

  it("scrolls to any row", async () => {
    headerHeight = 200
    const { box, ids } = await mount({ ...million, data })
    for (const index of [COUNT - 1, 400_000, 12, 700_123]) {
      captured.context.scrollRowIntoView(index)
      await tick()
      await tick()
      expect(ids()).toContain(`p${index}`)
      // (jsdom rounds a long height to six digits.)
      expect(outOfView(box, `p${index}`)).toBeLessThanOrEqual(50)
    }
  })

  it("keeps the row with the focus, also outside the shorter box", async () => {
    const { box, scroll } = await mount({ ...million, data })
    const row = box.querySelector<HTMLElement>("tr[data-row-id=p3]")!
    row.tabIndex = -1
    row.focus()
    const max = MAX_SCROLL_HEIGHT - VIEW
    for (const top of [max / 2, max, max / 3, 0]) {
      await scroll(top)
      expect(document.activeElement).toBe(row)
      expect(Math.abs(box.scrollHeight - MAX_SCROLL_HEIGHT)).toBeLessThan(200)
    }
  })

  it("keeps the last row, and what has the focus in it, when it opens", async () => {
    const { box, ids, scroll } = await mount({
      root: million.root,
      data,
    })
    const max = box.scrollHeight - VIEW
    await scroll(max)
    const last = box.querySelector<HTMLElement>(
      `tr[data-row-id=p${COUNT - 1}]`,
    )!
    last.tabIndex = -1
    last.focus()
    openHeight = 5 * ROW
    captured.table.getRow(`p${COUNT - 1}`).toggleExpanded()
    await tick()
    // A browser tells the size of what is new.
    observers.forEach(({ notify }) => notify())
    await tick()
    await tick()
    expect(document.activeElement).toBe(last)
    expect(textOf(last.nextElementSibling!)).toBe("About Person 00")
    expect(ids().at(-1)).toBe(`p${COUNT - 1}`)
    // Nothing sticks out: the end of the box is the end of the list. (jsdom
    // rounds a long height to six digits.)
    expect(box.scrollHeight - MAX_SCROLL_HEIGHT).toBeLessThanOrEqual(50)
  })

  it("stays at the same row when rows are added, and at the end when it gets shorter", async () => {
    const rows = rawBox(data)
    const { box, ids, scroll } = await mount({ ...million, data: rows })
    await scroll(9_000_000)
    const before = firstInView(box)!.index
    rows.value = [...data, person!]
    await tick()
    await tick()
    expect(firstInView(box)!.index).toBe(before)
    rows.value = data.slice(0, 1000)
    await tick()
    await tick()
    await scroll(box.scrollTop)
    expect(ids()).toContain("p999")
  }, 30_000) // Slow on a busy computer: it draws a million rows.
})
