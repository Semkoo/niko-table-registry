import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent } from "@testing-library/vue"
import { nextTick, ref, shallowRef, type Component } from "vue"
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
import DataTableGroupedRows from "@/components/niko-table/components/DataTableGroupedRows.vue"
import DataTableRowContextMenuSlot from "@/components/niko-table/components/DataTableRowContextMenuSlot.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableSkeleton from "@/components/niko-table/core/DataTableSkeleton.vue"
import DataTableVirtualizedBody from "@/components/niko-table/core/DataTableVirtualizedBody.vue"
import { MAX_SCROLL_HEIGHT } from "@/components/niko-table/lib/scaled-scroll"
import {
  useDataTable,
  type DataTableContext,
} from "@/components/niko-table/lib/use-data-table"
import type { DataTableColumns } from "@/components/niko-table/types"
import {
  captured,
  columns,
  mountTemplate,
  people,
  type Person,
} from "./helpers"

const ROW = 40
const VIEW = 400

// jsdom has no layout: the box is VIEW tall, a row ROW, and what is in the box
// is as tall as its spacers and rows.
let boxHeight = VIEW
const observers = new Set<() => void>()
const heightOf = (element: Element): number => {
  const spacer = element.querySelector<HTMLElement>("td[style*='height']")
  if (element.tagName === "TR")
    return spacer ? parseFloat(spacer.style.height) : ROW
  return [...element.querySelectorAll("tbody tr")].reduce(
    (sum, row) => sum + heightOf(row),
    0,
  )
}
const tops = new WeakMap<Element, number>()

beforeEach(() => {
  boxHeight = VIEW
  const define = (
    name: string,
    get: (this: HTMLElement) => number,
    set?: (this: HTMLElement, value: number) => void,
  ) =>
    vi
      .spyOn(HTMLElement.prototype, name as never, "get")
      .mockImplementation(get as never) && set
  define("clientHeight", function () {
    return this.dataset.slot === "table-container" ? boxHeight : 0
  })
  vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(
    function (this: Element) {
      return Math.max(heightOf(this), boxHeight)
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
    this.scrollTop = (to as ScrollToOptions).top ?? 0
    this.dispatchEvent(new Event("scroll"))
  }
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      const height = this.tagName === "TR" ? ROW : 0
      const width = Number(this.getAttribute("data-width") ?? 0)
      return { height, width } as DOMRect
    },
  )
  vi.stubGlobal(
    "ResizeObserver",
    class {
      notify: () => void
      constructor(callback: ResizeObserverCallback) {
        this.notify = () => callback([], this as unknown as ResizeObserver)
      }
      observe() {
        observers.add(this.notify)
      }
      unobserve() {}
      disconnect() {
        observers.delete(this.notify)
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

const context: { current: DataTableContext<Person> } = {
  current: undefined as never,
}
const Context: Component = {
  setup() {
    context.current = useDataTable<Person>()
    return () => null
  },
}

const table = (body = "<DataTableVirtualizedBody :estimate-size='40' />") => `
  <DataTableRoot :data="data" :columns="columns" v-bind="root ?? {}">
    <template #expanded="{ row }">About {{ row.original.name }}</template>
    <Capture /><Context />
    <DataTable><DataTableHeader />${body}</DataTable>
  </DataTableRoot>`

async function mount(
  setup: Record<string, unknown> & { data: unknown },
  body?: string,
) {
  const result = mountTemplate(
    table(body),
    () => ({ columns, root: undefined, ...setup }),
    {
      Context,
      DataTableColumnResize,
      DataTableEmptyBody,
      DataTableGroupedRows,
      DataTableRowContextMenuSlot,
      DataTableSkeleton,
      DataTableVirtualizedBody,
    },
  )
  await nextTick()
  await nextTick()
  const box = result.container.querySelector<HTMLElement>(
    "[data-slot=table-container]",
  )!
  return {
    ...result,
    box,
    ids: () =>
      [...box.querySelectorAll<HTMLElement>("tbody tr[data-row-id]")].map(
        row => row.dataset.rowId!,
      ),
    /** The rows on screen: [place in the list, distance from the top]. */
    async scroll(top: number) {
      box.scrollTop = top
      box.dispatchEvent(new Event("scroll"))
      await nextTick()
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
      columns: [
        {
          accessorKey: "name",
          cell: ({ row }) => {
            drawn.push(row.id)
            return row.original.name
          },
        },
      ] satisfies DataTableColumns<Person>,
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
    const tall = `<DataTableVirtualizedBody :estimate-size="20" />`
    const { box } = await mount({ data: people(100) }, tall)
    // The drawn ones are 40, the others still count as 20.
    expect(box.scrollHeight).toBeGreaterThan(100 * 20)
    const fixed = await mount(
      { data: people(100) },
      `<DataTableVirtualizedBody :estimate-size="20" fixed-row-height />`,
    )
    const spacer = fixed.box.querySelector<HTMLElement>("tbody td[style]")!
    expect(parseFloat(spacer.style.height)).toBe(
      (100 - fixed.ids().length) * 20,
    )
  })

  it("follows new rows, a filter and the empty state", async () => {
    const data = ref(people(1000))
    const { box, ids, scroll, getByText } = await mount(
      { data },
      `<DataTableVirtualizedBody :estimate-size="40">
        <DataTableEmptyBody>Nothing here</DataTableEmptyBody>
      </DataTableVirtualizedBody>`,
    )
    await scroll(900 * ROW)
    data.value = people(5)
    await nextTick()
    await scroll(box.scrollTop)
    expect(ids()).toEqual(["p0", "p1", "p2", "p3", "p4"])
    data.value = []
    await nextTick()
    expect(getByText("Nothing here")).toBeTruthy()
  })

  it("shows the skeleton in place of the rows, with no gap above it", async () => {
    const { box, ids } = await mount(
      { data: people(1000), root: { isLoading: true } },
      `<DataTableVirtualizedBody><DataTableSkeleton /></DataTableVirtualizedBody>`,
    )
    expect(ids()).toEqual([])
    expect(box.querySelectorAll("tbody tr")).toHaveLength(5)
  })

  it("opens a row, and counts what is in it", async () => {
    const { box } = await mount({ data: people(1000) })
    const height = box.scrollHeight
    captured.table.getRow("p2").toggleExpanded()
    await nextTick()
    await nextTick()
    const open = box.querySelector("[data-slot=datatable-expanded-row]")!
    expect(open.textContent).toBe("About Person 02")
    expect(open.previousElementSibling!.getAttribute("data-row-id")).toBe("p2")
    // The spacer below stayed the same: the new pixels are the open row's.
    expect(box.scrollHeight).toBe(height + ROW)
  })

  it("draws group rows, row classes and cell classes", async () => {
    const { box } = await mount(
      {
        data: people(100).map((person, i) => ({
          ...person,
          name: `N${i % 50}`,
        })),
        root: {
          initialState: { grouping: ["name"], expanded: { "name:N0": true } },
        },
        rowClass: (row: Person) => (row.id === "p0" ? "is-first" : undefined),
        cellClass: (row: Person, id: string) =>
          row.id === "p0" && id === "age" ? "is-age" : undefined,
      },
      `<DataTableVirtualizedBody :row-class="rowClass" :cell-class="cellClass">
        <DataTableGroupedRows />
      </DataTableVirtualizedBody>`,
    )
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
    const { box, findByText } = await mount(
      { data: people(1000), onRowClick },
      `<DataTableVirtualizedBody :estimate-size="40" @row-click="onRowClick">
        <DataTableRowContextMenuSlot>Actions</DataTableRowContextMenuSlot>
      </DataTableVirtualizedBody>`,
    )
    const cell = box.querySelector("tr[data-row-id=p3] td")!
    await fireEvent.click(cell)
    expect(onRowClick.mock.calls[0]![0].id).toBe("p3")
    await fireEvent.contextMenu(cell)
    expect(await findByText("Actions")).toBeTruthy()
  })

  it("scrolls to a row that is not drawn", async () => {
    const { ids } = await mount({ data: people(1000) })
    context.current.scrollRowIntoView(700, { align: "center" })
    await nextTick()
    expect(ids()).toContain("p700")
    context.current.flashRows(["p20"])
    await nextTick()
    await nextTick()
    expect(
      document.querySelectorAll("tr[data-row-id=p20] [data-flash]"),
    ).toHaveLength(2)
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
    await nextTick()
    await nextTick()
    observer.disconnect()
    expect([...changed]).toEqual(["p2"])
  })

  it("marks the columns and rows a grid has selected", async () => {
    const { box } = await mount({ data: people(100) })
    context.current.activeCell.value = {
      columnIds: new Set(["age"]),
      rowRange: { min: 1, max: 2 },
    }
    await nextTick()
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

describe("the row with the focus", () => {
  it("stays on the page out of view, until the focus leaves", async () => {
    const { container, ids, scroll } = await mount(
      { data: people(500), columns },
      `<DataTableVirtualizedBody :estimate-size="40">
         <button type="button">After</button>
       </DataTableVirtualizedBody>`,
    )
    const row = container.querySelector<HTMLElement>("tr[data-row-id=p1]")!
    row.tabIndex = 0
    row.focus()
    await scroll(8000)
    expect(ids()).toContain("p200")
    expect(document.activeElement).toBe(row)
    row.blur()
    await nextTick()
    await nextTick()
    expect(ids()).not.toContain("p1")
  })
})

describe("column widths", () => {
  const widthOf = (box: HTMLElement) =>
    [...box.querySelectorAll<HTMLElement>("th")].map(th => th.style.width)

  it("stay as the first rows made them, until other columns show", async () => {
    const natural: Record<string, number> = { name: 300, age: 100 }
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(
      function (this: HTMLElement) {
        const width =
          this.tagName === "TABLE" ? 800 : (natural[this.dataset.colId!] ?? 0)
        return { width, height: ROW } as DOMRect
      },
    )
    const { box } = await mount({ data: people(1000) })
    const element = box.querySelector("table")!
    // They fill the table.
    expect(widthOf(box)).toEqual(["600px", "200px"])
    expect(element.style.tableLayout).toBe("fixed")

    captured.table.getColumn("age")!.toggleVisibility(false)
    await nextTick()
    await nextTick()
    expect(widthOf(box)).toEqual(["800px"])
  })

  it("are each column's own when one in the middle is pinned", async () => {
    const natural: Record<string, number> = { id: 100, name: 300, age: 50 }
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(
      function (this: HTMLElement) {
        const width =
          this.tagName === "TABLE" ? 550 : (natural[this.dataset.colId!] ?? 0)
        return { width, height: ROW } as DOMRect
      },
    )
    const { box } = await mount({
      data: people(1000),
      columns: ["id", "age", "name"].map(id => ({ accessorKey: id })),
      root: { initialState: { columnPinning: { start: ["age"], end: [] } } },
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
    const { box } = await mount(
      {
        data: people(1000),
        columns: [
          { accessorKey: "name", header: "Name" },
          { accessorKey: "age", header: "Age", size: 90 },
        ],
      },
      `<DataTableVirtualizedBody /><DataTableColumnResize />`,
    )
    expect(widthOf(box)).toEqual(["", "90px"])
  })
})

describe("@near-end", () => {
  const body = `<DataTableVirtualizedBody :estimate-size="40" :prefetch-threshold="5" @near-end="onNearEnd" />`

  it("comes once for each length, when the last rows are near", async () => {
    const onNearEnd = vi.fn()
    const data = shallowRef(people(100))
    const { scroll } = await mount({ data, onNearEnd }, body)
    expect(onNearEnd).not.toHaveBeenCalled()
    await scroll(80 * ROW)
    await scroll(80 * ROW)
    expect(onNearEnd).toHaveBeenCalledTimes(1)
    await scroll(81 * ROW)
    expect(onNearEnd).toHaveBeenCalledTimes(1)
    data.value = people(102)
    await nextTick()
    expect(onNearEnd).toHaveBeenCalledTimes(2)
    data.value = people(300)
    await nextTick()
    expect(onNearEnd).toHaveBeenCalledTimes(2)
    await scroll(290 * ROW)
    await scroll(290 * ROW)
    expect(onNearEnd).toHaveBeenCalledTimes(3)
  })

  it("does not ask when other rows start at the top", async () => {
    const onNearEnd = vi.fn()
    const data = shallowRef(people(200))
    const { box, scroll } = await mount({ data, onNearEnd }, body)
    await scroll(150 * ROW)
    expect(onNearEnd).not.toHaveBeenCalled()
    // As after a filter: a shorter list, and the scroll event comes later.
    data.value = people(100)
    box.scrollTop = 0
    await nextTick()
    expect(onNearEnd).not.toHaveBeenCalled()
  })

  it("waits for a hidden box to be shown", async () => {
    boxHeight = 0
    const onNearEnd = vi.fn()
    await mount({ data: people(10), onNearEnd }, body)
    expect(onNearEnd).not.toHaveBeenCalled()
    boxHeight = VIEW
    for (const notify of observers) notify()
    await nextTick()
    expect(onNearEnd).toHaveBeenCalledTimes(1)
  })
})

// Each test builds a million rows: 3 seconds on CI, and more when it is busy.
describe("a list taller than the browser allows", { timeout: 20_000 }, () => {
  // Plain strings: a million people take a while.
  const COUNT = 1_000_000
  const data = Array.from({ length: COUNT }, (_, i) => ({ id: `p${i}` }))
  const million = {
    data,
    columns: [{ accessorKey: "id" }] satisfies DataTableColumns<{ id: string }>,
  }
  const body = `<DataTableVirtualizedBody :estimate-size="40" fixed-row-height />`
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(300)
    await nextTick()
  }

  it("reaches the first and the last row, and all between", async () => {
    const { box, ids, scroll } = await mount(million, body)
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
    const { box, scroll } = await mount(million, body)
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
    const { ids } = await mount(million, body)
    for (const index of [COUNT - 1, 400_000, 12, 700_123]) {
      context.current.scrollRowIntoView(index)
      await nextTick()
      await nextTick()
      expect(ids()).toContain(`p${index}`)
    }
  })

  it("stays at the same row when rows are added, and at the end when it gets shorter", async () => {
    const rows = shallowRef(data)
    const { box, ids, scroll } = await mount({ ...million, data: rows }, body)
    await scroll(9_000_000)
    const before = firstInView(box)!.index
    rows.value = [...data, { id: "new" }]
    await nextTick()
    await nextTick()
    expect(firstInView(box)!.index).toBe(before)
    rows.value = data.slice(0, 1000)
    await nextTick()
    await nextTick()
    await scroll(box.scrollTop)
    expect(ids()).toContain("p999")
  })
})
