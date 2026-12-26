import { fireEvent, render, screen, waitFor } from "@testing-library/svelte"
import userEvent from "@testing-library/user-event"
import type {
  ColumnPinningState,
  ColumnSizingState,
  GroupingState,
} from "@tanstack/svelte-table"
import { tick } from "svelte"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { DataTableColumns } from "#lib/components/niko-table/types.js"
import HeaderMenus from "./fixtures/HeaderMenus.svelte"
import SavedSizes from "./fixtures/SavedSizes.svelte"
import Sized from "./fixtures/Sized.svelte"
import Table from "./fixtures/Table.svelte"
import { captured, columns, people, type Person } from "./helpers"
import { box, rawBox } from "./state.svelte"

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const headerOf = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`thead [data-col-id="${id}"]`)!
const cellOf = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`tbody [data-col-id="${id}"]`)!
const tableStyle = (container: Element) =>
  container.querySelector("table")!.style
const idsOf = (container: Element) =>
  [...container.querySelectorAll("tbody tr:first-child td")].map(cell =>
    cell.getAttribute("data-col-id"),
  )
const items = () =>
  screen.queryAllByRole("menuitem").map(item => item.textContent!.trim())
/** Opens a menu by keyboard and says what is in it. */
async function open(name: string, column = 0) {
  screen.getAllByRole("button", { name })[column]!.focus()
  await userEvent.keyboard("{Enter}")
  await screen.findByRole("menu")
  return items()
}
async function choose(name: string) {
  await userEvent.click(screen.getByRole("menuitem", { name }))
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull())
}

it("leaves a column's width to its content, unless it sets a size", () => {
  const { getAllByRole } = render(Table, {
    root: {
      data: people(1),
      columns: [columns[0]!, { ...columns[1]!, size: 40 }],
    },
  })
  expect(getAllByRole("columnheader").map(th => th.style.width)).toEqual([
    "",
    "40px",
  ])
})

describe("pinning", () => {
  const sized: DataTableColumns<Person> = [
    { id: "select", size: 40, cell: () => "" },
    { accessorKey: "name", header: "Name", size: 100 },
    { accessorKey: "age", header: "Age", size: 80 },
    { id: "actions", size: 60, cell: () => "" },
  ]
  const mountPinned = (start: ColumnPinningState, from = sized) => {
    const pinning = rawBox(start)
    const view = render(HeaderMenus, {
      data: people(2),
      columns: from,
      pinning,
    })
    return { ...view, pinning }
  }

  it("moves a pinned column to its side and keeps it there", async () => {
    const { container, pinning } = mountPinned({ start: ["age"], end: [] })
    expect(idsOf(container)).toEqual(["age", "select", "name", "actions"])
    const age = cellOf(container, "age")
    expect(age.style.position).toBe("sticky")
    expect(age.style.left).toBe("0px")
    expect(age.style.width).toBe("80px")
    expect(headerOf(container, "age").style.zIndex).toBe("20")
    expect(cellOf(container, "actions").style.position).toBe("")

    captured.table.getColumn("actions")!.pin("end")
    captured.table.getColumn("age")!.pin(false)
    await tick()
    expect(pinning.value).toEqual({ start: [], end: ["actions"] })
    expect(cellOf(container, "age").style.position).toBe("")
    expect(cellOf(container, "actions").style.right).toBe("0px")
  })

  it("takes the checkbox column along with the first column", async () => {
    const { container, pinning } = mountPinned({ start: ["name"], end: [] })
    expect(idsOf(container)).toEqual(["select", "name", "age", "actions"])
    expect(cellOf(container, "name").style.left).toBe("40px")
    expect(pinning.value.start).toEqual(["name"])
    pinning.value = { start: [], end: ["name"] }
    await tick()
    expect(idsOf(container)).toEqual(["age", "actions", "select", "name"])
  })

  it("does not stick a header over several columns", () => {
    const { container } = mountPinned({ start: ["name"], end: [] }, [
      { id: "who", header: "Who", columns },
    ])
    expect(headerOf(container, "who").style.position).toBe("")
    expect(headerOf(container, "name").style.position).toBe("sticky")
  })

  it("is chosen in the header, and the button shows it", async () => {
    const pinning = rawBox<ColumnPinningState>({ start: [], end: [] })
    const { container } = render(HeaderMenus, {
      data: people(1),
      draw: "buttons",
      pinning,
      columns: [
        // Its id is `name_length`.
        { accessorKey: "name.length", enableGrouping: false },
        { accessorKey: "age", enablePinning: false, enableGrouping: false },
      ],
    })
    expect(headerOf(container, "age").querySelector("button")).toBeNull()
    const button = screen.getByRole("button", { name: "Pin column" })
    expect(button.className).toContain("opacity-0")
    expect(await open("Pin column")).toEqual(["Pin to Left", "Pin to Right"])
    await choose("Pin to Right")
    expect(pinning.value).toEqual({ start: [], end: ["name_length"] })
    expect(button.className).toContain("text-primary")
    // For whoever goes on with the keyboard.
    expect(document.activeElement).toBe(button)

    expect(await open("Pin column")).toEqual([
      "Pin to Left",
      "Pin to Right",
      "Unpin",
    ])
    const isOn = (name: string) =>
      !!screen.getByRole("menuitem", { name }).querySelector("svg.lucide-check")
    expect([isOn("Pin to Left"), isOn("Pin to Right")]).toEqual([false, true])
    // Pinned from elsewhere while the menu is open.
    captured.table.getColumn("name_length")!.pin("start")
    await tick()
    expect([isOn("Pin to Left"), isOn("Pin to Right")]).toEqual([true, false])
    await choose("Unpin")
    expect(pinning.value).toEqual({ start: [], end: [] })
    expect(button.className).not.toContain("text-primary")
  })
})

describe("grouping from a header", () => {
  const four = people(4).map((person, i) => ({ ...person, name: `N${i % 2}` }))
  const mountGroups = (draw: "buttons" | "actions") => {
    const grouping = rawBox<GroupingState>([])
    const view = render(HeaderMenus, {
      data: four,
      draw,
      grouping,
      columns: [
        { accessorKey: "name", enablePinning: false },
        { accessorKey: "age", enablePinning: false, enableGrouping: false },
      ],
    })
    return { ...view, grouping }
  }

  it("groups by a column, and stops", async () => {
    const { container, grouping } = mountGroups("buttons")
    expect(headerOf(container, "age").querySelector("button")).toBeNull()
    expect(await open("Group column")).toEqual(["Group by"])
    await choose("Group by")
    expect(grouping.value).toEqual(["name"])
    expect(container.querySelectorAll("tbody tr")).toHaveLength(2)
    const button = screen.getByRole("button", { name: "Group column" })
    expect(button.className).toContain("text-primary")

    expect(await open("Group column")).toEqual(["Stop grouping by"])
    await choose("Stop grouping by")
    expect(grouping.value).toEqual([])
    expect(container.querySelectorAll("tbody tr")).toHaveLength(4)
  })

  it("turns grouping on from a menu nobody has opened yet", async () => {
    const { container, grouping } = mountGroups("actions")
    expect(await open("Column Actions")).toEqual(["Group by"])
    await choose("Group by")
    expect(grouping.value).toEqual(["name"])
    expect(container.querySelectorAll("tbody tr")).toHaveLength(2)
  })
})

describe("resizing", () => {
  const sized: DataTableColumns<Person> = [
    { accessorKey: "name", header: "Name", size: 100 },
    { accessorKey: "age", header: "Age", size: 80, maxSize: 200 },
    { id: "actions", size: 60, enableResizing: false, cell: () => "…" },
  ]
  const mountSized = (
    from: DataTableColumns<Person> = sized,
    start: ColumnSizingState = {},
    props: { withTitles?: boolean; withAutoFit?: boolean } = {},
  ) => {
    const sizing = box(start)
    const onSizes = vi.fn()
    return {
      ...render(Sized, { columns: from, sizing, onSizes, ...props }),
      sizing,
      onSizes,
    }
  }
  const handleOf = (container: Element, id: string) =>
    headerOf(container, id).querySelector<HTMLElement>("[role=separator]")!
  const lineIn = (container: Element) =>
    container.querySelector<HTMLElement>("[data-slot=column-resize-preview]")
  const letters = (width: number) =>
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      measureText: (text: string) => ({ width: text.length * width }),
    } as never)

  it("lets the first column fill the table, and the next once it is sized", async () => {
    const { container, sizing } = mountSized()
    expect(tableStyle(container).tableLayout).toBe("fixed")
    expect(tableStyle(container).width).toBe("100%")
    expect(tableStyle(container).minWidth).toBe("240px")
    expect(headerOf(container, "name").style.width).toBe("")
    expect(cellOf(container, "age").style.width).toBe("80px")
    expect(handleOf(container, "actions")).toBeNull()

    sizing.value = { name: 150 }
    await tick()
    expect(cellOf(container, "name").style.width).toBe("150px")
    expect(cellOf(container, "age").style.width).toBe("")
    sizing.value = { name: 150, age: 90 }
    await tick()
    expect(tableStyle(container).width).toBe("300px")
  })

  it("changes nothing on a table that cannot be resized", () => {
    const { container } = render(Table, {
      root: { data: people(1), columns: sized },
    })
    expect(tableStyle(container).tableLayout).toBe("")
    expect(container.querySelector("[role=separator]")).toBeNull()
    expect(cellOf(container, "name").style.width).toBe("100px")
  })

  it("works with the keyboard, within the column's limits", async () => {
    const { container, sizing } = mountSized()
    const age = handleOf(container, "age")
    expect(age.tabIndex).toBe(0)
    expect(age.getAttribute("aria-label")).toContain("Resize column")
    expect(age.getAttribute("aria-valuemin")).toBe("40")
    expect(age.getAttribute("aria-valuemax")).toBe("200")
    await fireEvent.keyDown(age, { key: "ArrowRight" })
    expect(sizing.value).toEqual({ age: 88 })
    expect(age.getAttribute("aria-valuenow")).toBe("88")
    await fireEvent.keyDown(age, { key: "ArrowLeft", shiftKey: true })
    expect(sizing.value).toEqual({ age: 48 })
    await fireEvent.keyDown(age, { key: "ArrowLeft", shiftKey: true })
    expect(sizing.value).toEqual({ age: 40 })

    // The column that fills starts from the width it has on screen.
    const name = headerOf(container, "name")
    vi.spyOn(name, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 500, 40),
    )
    const handle = handleOf(container, "name")
    await fireEvent.focus(handle)
    expect(handle.getAttribute("aria-valuenow")).toBe("500")
    await fireEvent.keyDown(handle, { key: "ArrowRight" })
    expect(sizing.value.name).toBe(508)
  })

  it("fits a column to its text", async () => {
    const width = vi.fn(() => new DOMRect(0, 0, 70, 20))
    Object.assign(Range.prototype, { getBoundingClientRect: width })
    const { container, sizing } = mountSized()
    await fireEvent.dblClick(handleOf(container, "age"))
    expect(sizing.value).toEqual({ age: 122 })
    width.mockReturnValue(new DOMRect(0, 0, 900, 20))
    await fireEvent.keyDown(handleOf(container, "name"), { key: "Enter" })
    expect(sizing.value.name).toBe(952)
    await fireEvent.keyDown(handleOf(container, "age"), { key: "Enter" })
    expect(sizing.value.age).toBe(200)
  })

  it("draws a line while dragging, and no cell until the drag ends", async () => {
    vi.stubGlobal("requestAnimationFrame", undefined)
    const drawn: string[] = []
    const { container, sizing } = mountSized([
      ...sized,
      {
        id: "plain",
        enableResizing: false,
        header: () => {
          drawn.push("header")
          return "Plain"
        },
        cell: ({ row }) => {
          drawn.push(row.id)
          return row.id
        },
      },
    ])
    const observer = new MutationObserver(() => {})
    observer.observe(container.querySelector("tbody")!, {
      subtree: true,
      attributes: true,
      childList: true,
    })
    drawn.length = 0

    await fireEvent.mouseDown(handleOf(container, "age"), { clientX: 100 })
    for (const clientX of [105, 110, 130]) {
      await fireEvent.mouseMove(document, { clientX })
      await tick()
      // Before any callback could take them.
      expect(observer.takeRecords()).toEqual([])
    }
    expect(lineIn(container)?.style.left).toBe("30px")
    expect(sizing.value).toEqual({})

    await fireEvent.mouseUp(document, { clientX: 130 })
    expect(lineIn(container)).toBeNull()
    expect(sizing.value).toEqual({ age: 110 })
    expect(cellOf(container, "age").style.width).toBe("110px")
    // Even then the content of the cells stays: only their widths change.
    expect(drawn).toEqual([])
  })

  it("drags the column that fills, and forgets a drag that is taken away", async () => {
    const { container, sizing, unmount } = mountSized()
    vi.spyOn(
      headerOf(container, "name"),
      "getBoundingClientRect",
    ).mockReturnValue(new DOMRect(0, 0, 500, 40))
    const pointer = async (target: EventTarget, type: string, clientX = 0) => {
      target.dispatchEvent(new MouseEvent(type, { clientX, bubbles: true }))
      await tick()
    }
    await pointer(handleOf(container, "name"), "pointerdown", 500)
    await pointer(window, "pointermove", 480)
    expect(lineIn(container)?.style.left).toBe("480px")
    await pointer(window, "pointercancel")
    expect(lineIn(container)).toBeNull()
    await pointer(window, "pointerup", 300)
    expect(sizing.value).toEqual({})

    await pointer(handleOf(container, "name"), "pointerdown", 500)
    await pointer(window, "pointerup", 450)
    expect(sizing.value).toEqual({ name: 450 })

    // `age` fills now.
    await pointer(handleOf(container, "age"), "pointerdown", 100)
    unmount()
    await pointer(window, "pointerup", 150)
    expect(sizing.value).toEqual({ name: 450 })
  })

  it("keeps its events from a header that can be dragged", async () => {
    const { container } = mountSized()
    const heard: string[] = []
    const types = ["mousedown", "pointerdown", "touchstart", "click"]
    for (const type of types)
      headerOf(container, "age").addEventListener(type, () => heard.push(type))
    const handle = handleOf(container, "age")
    for (const type of types)
      handle.firstElementChild!.dispatchEvent(
        Object.assign(new MouseEvent(type, { bubbles: true }), {
          touches: [{}],
        }),
      )
    expect(heard).toEqual([])
  })

  it("sizes columns under a group from the columns, not the group", () => {
    const { container } = mountSized(
      [{ id: "who", header: "Who", columns: sized.slice(0, 2) }, sized[2]!],
      { name: 300 },
    )
    const cols = [...container.querySelectorAll<HTMLElement>("colgroup > col")]
    expect(cols.map(col => col.style.width)).toEqual(["300px", "", "60px"])
    expect(headerOf(container, "who").style.width).toBe("")
    // The group has a handle for both; the place above `actions` has none.
    expect(
      container.querySelectorAll("thead tr:first-child [role=separator]"),
    ).toHaveLength(1)
  })

  it("resizes a column with a nested key", async () => {
    const { container, sizing } = mountSized([
      { accessorKey: "name" },
      { accessorKey: "name.length", size: 80 },
    ])
    await fireEvent.keyDown(handleOf(container, "name_length"), {
      key: "ArrowRight",
    })
    expect(sizing.value).toEqual({ name_length: 88 })
    expect(cellOf(container, "name_length").style.width).toBe("88px")
  })

  describe("a group header", () => {
    /** With the widths the columns have on screen. */
    const mountGroup = (from = sized.slice(0, 2)) => {
      const view = mountSized([
        { id: "who", header: "Who", columns: from },
        sized[2]!,
      ])
      const { container } = view
      for (const [id, width] of Object.entries({ name: 300, age: 100 }))
        vi.spyOn(
          headerOf(container, id),
          "getBoundingClientRect",
        ).mockReturnValue(new DOMRect(0, 0, width, 40))
      return { ...view, handle: handleOf(container, "who") }
    }

    it("sizes the columns under it with the keyboard", async () => {
      const { handle, sizing } = mountGroup()
      await fireEvent.keyDown(handle, { key: "ArrowRight" })
      // In proportion, and nothing for the group itself.
      expect(sizing.value).toEqual({ name: 306, age: 102 })
      expect(handle.getAttribute("aria-valuenow")).toBe("408")
    })

    it("sizes them the same with a drag", async () => {
      const { container, handle, sizing } = mountGroup()
      const pointer = async (
        at: EventTarget,
        type: string,
        clientX: number,
      ) => {
        at.dispatchEvent(new MouseEvent(type, { clientX, bubbles: true }))
        await tick()
      }
      await pointer(handle, "pointerdown", 400)
      await fireEvent.mouseDown(handle, { clientX: 400 })
      await pointer(window, "pointermove", 440)
      expect(lineIn(container)).toBeTruthy()
      await pointer(window, "pointerup", 440)
      await fireEvent.mouseUp(document, { clientX: 440 })
      expect(lineIn(container)).toBeNull()
      expect(sizing.value).toEqual({ name: 330, age: 110 })
    })

    it("fits each of them to its text", async () => {
      Object.assign(Range.prototype, {
        getBoundingClientRect: () => new DOMRect(0, 0, 70, 20),
      })
      const { handle, sizing } = mountGroup()
      await fireEvent.keyDown(handle, { key: "Enter" })
      expect(sizing.value).toEqual({ name: 122, age: 122 })
    })

    it("leaves a column that opts out alone", async () => {
      const [name, age] = sized
      const fixed = { ...age!, enableResizing: false }
      const { handle, sizing } = mountGroup([name!, fixed])
      await fireEvent.keyDown(handle, { key: "ArrowRight" })
      expect(sizing.value).toEqual({ name: 308 })
    })

    it("has no handle when all of them opt out", () => {
      const { handle } = mountGroup(
        sized.slice(0, 2).map(column => ({ ...column, enableResizing: false })),
      )
      expect(handle).toBeNull()
    })
  })

  it("starts no column narrower than its title", async () => {
    letters(20)
    const { container, sizing } = mountSized()
    await tick()
    // 3 letters of 20px, and 28px around them.
    expect(cellOf(container, "age").style.width).toBe("88px")
    sizing.value = { age: 50 }
    await tick()
    expect(cellOf(container, "age").style.width).toBe("50px")
  })

  it("fits a title from a header snippet too, and cuts it off when narrower", async () => {
    letters(20)
    const { container } = mountSized(
      [
        { accessorKey: "name" },
        { accessorKey: "age", size: 50, meta: { label: "Years" } },
      ],
      {},
      { withTitles: true },
    )
    await tick()
    // 5 letters of 20px, 28px around them and 24px for the sort button.
    expect(headerOf(container, "age").style.width).toBe("152px")
    expect(headerOf(container, "age").className).toContain("truncate")
  })

  describe("auto-fit", () => {
    let resize: (width: number) => Promise<void>
    beforeEach(() => {
      const callbacks = new Set<() => void>()
      vi.stubGlobal(
        "ResizeObserver",
        class {
          callback: () => void
          constructor(callback: () => void) {
            this.callback = callback
          }
          observe() {
            callbacks.add(this.callback)
          }
          unobserve() {}
          disconnect() {
            callbacks.delete(this.callback)
          }
        },
      )
      resize = async width => {
        vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(
          width,
        )
        callbacks.forEach(callback => callback())
        await tick()
      }
    })

    it("shares the width that is left, until someone resizes", async () => {
      const { container, sizing, onSizes } = mountSized(
        sized,
        {},
        { withAutoFit: true },
      )
      expect(sizing.value).toEqual({})
      // `age` stops at its most, so `name` gets the rest.
      await resize(800)
      expect(sizing.value).toEqual({ name: 540, age: 200 })
      // At once, not in steps that each draw the table.
      expect(onSizes).toHaveBeenCalledTimes(1)
      await resize(900)
      expect(sizing.value).toEqual({ name: 640, age: 200 })
      await fireEvent.keyDown(handleOf(container, "name"), {
        key: "ArrowLeft",
        shiftKey: true,
      })
      await resize(1000)
      expect(sizing.value).toEqual({ name: 600, age: 200 })
    })

    it.each([
      [{ b: 100 }, { a: 400, b: 100, c: 400 }],
      [
        { b: 120, d: 120 },
        { a: 330, b: 120, d: 120, c: 330 },
      ],
    ])(
      "shares equally around columns with a most of %o",
      async (most, fits) => {
        const from = Object.keys(fits).map(id => ({
          id,
          size: 100,
          maxSize: (most as Record<string, number>)[id],
          cell: () => id,
        }))
        const { sizing } = mountSized(from, {}, { withAutoFit: true })
        await resize(900)
        expect(sizing.value).toEqual(fits)
      },
    )

    it("does not mind a width saved for a column that is gone", async () => {
      const { sizing } = mountSized(sized, { gone: 90 }, { withAutoFit: true })
      await resize(800)
      expect(sizing.value).toEqual({ gone: 90, name: 540, age: 200 })
      await resize(900)
      expect(sizing.value).toEqual({ gone: 90, name: 640, age: 200 })
    })

    it("leaves a width of a column that is hidden", async () => {
      const { sizing } = mountSized(sized, { age: 90 }, { withAutoFit: true })
      captured.table.getColumn("age")!.toggleVisibility(false)
      await resize(800)
      expect(sizing.value).toEqual({ age: 90 })
    })

    it("never makes the table wider than its box", async () => {
      const many = Array.from({ length: 7 }, (_, i) => ({
        id: `c${i}`,
        size: 100,
        cell: () => i,
      }))
      const { sizing } = mountSized(many, {}, { withAutoFit: true })
      await resize(704)
      const widths = Object.values(sizing.value)
      const total = widths.reduce((sum, width) => sum + width, 0)
      expect(total).toBeGreaterThanOrEqual(703)
      expect(total).toBeLessThanOrEqual(704)
    })

    it("leaves widths that are already there", async () => {
      const { sizing } = mountSized(sized, { name: 120 }, { withAutoFit: true })
      await resize(800)
      expect(sizing.value).toEqual({ name: 120 })
      // Also once they are gone, until the table is mounted again.
      sizing.value = {}
      await resize(900)
      expect(sizing.value).toEqual({})
    })

    it("shares again when a column is hidden", async () => {
      const { sizing } = mountSized(sized, {}, { withAutoFit: true })
      await resize(800)
      captured.table.getColumn("age")!.toggleVisibility(false)
      await tick()
      expect(sizing.value.name).toBe(740)
    })

    it("leaves widths that this browser has saved", async () => {
      localStorage.setItem("fit", JSON.stringify({ name: 120 }))
      const { container } = render(SavedSizes, {
        storageKey: "fit",
        withAutoFit: true,
      })
      await resize(800)
      expect(cellOf(container, "name").style.width).toBe("120px")
      expect(localStorage.getItem("fit")).toBe(JSON.stringify({ name: 120 }))
      localStorage.clear()
    })
  })

  describe("saved widths", () => {
    const KEY = "test-widths"
    afterEach(() => {
      vi.restoreAllMocks()
      localStorage.clear()
    })
    const mountSaved = async (storageKey = KEY) => {
      const view = render(SavedSizes, { storageKey })
      await tick()
      return view
    }
    const stored = (key = KEY) =>
      JSON.parse(localStorage.getItem(key) ?? "null")
    const press = (container: Element, key = "ArrowRight") =>
      fireEvent.keyDown(handleOf(container, "age"), { key })
    const widthOf = (container: Element, id = "age") =>
      cellOf(container, id).style.width
    /** What another tab did, as the browser tells it. */
    const fromOtherTab = async (
      key: string | null,
      newValue: string | null,
    ) => {
      if (key && newValue !== null) localStorage.setItem(key, newValue)
      else localStorage.clear()
      window.dispatchEvent(
        new StorageEvent("storage", {
          key,
          newValue,
          storageArea: localStorage,
        }),
      )
      await tick()
    }

    it("come back, are saved at once, and can be reset", async () => {
      localStorage.setItem(KEY, JSON.stringify({ age: 150, name_length: 90 }))
      const { container } = await mountSaved()
      expect(widthOf(container)).toBe("150px")
      expect(widthOf(container, "name_length")).toBe("90px")
      void press(container)
      expect(stored()).toEqual({ age: 158, name_length: 90 })
      await tick()
      await fireEvent.click(screen.getByText("Reset widths"))
      expect(stored()).toEqual({})
      expect(widthOf(container)).toBe("80px")
    })

    it("save nothing until someone resizes", async () => {
      await mountSaved()
      expect(localStorage.length).toBe(0)
    })

    it("follow another tab, and ignore what is not a width", async () => {
      localStorage.setItem(KEY, "{not json")
      const { container } = await mountSaved()
      expect(widthOf(container)).toBe("80px")
      await fromOtherTab("something-else", JSON.stringify({ age: 111 }))
      expect(widthOf(container)).toBe("80px")
      await fromOtherTab(
        KEY,
        JSON.stringify({ age: 130, name: "wide", name_length: -4 }),
      )
      expect(widthOf(container)).toBe("130px")
      expect(widthOf(container, "name_length")).toBe("60px")
      expect(widthOf(container, "name")).toBe("")
      // It cleared everything: the key is `null` then.
      await fromOtherTab(null, null)
      expect(widthOf(container)).toBe("80px")
    })

    it.each(["null", "[150]", "7", '"wide"'])("ignore %s", async raw => {
      localStorage.setItem(KEY, raw)
      const { container } = await mountSaved()
      expect(widthOf(container)).toBe("80px")
    })

    it("belong to their key, also when it changes", async () => {
      localStorage.setItem("b", JSON.stringify({ age: 170 }))
      const { container, rerender } = await mountSaved("a")
      await press(container)
      await rerender({ storageKey: "b" })
      expect(widthOf(container)).toBe("170px")
      await press(container)
      expect([stored("a"), stored("b")]).toEqual([{ age: 88 }, { age: 178 }])
      await rerender({ storageKey: "c" })
      expect(widthOf(container)).toBe("80px")
      expect(stored("c")).toBeNull()
    })

    it("last until the page closes when the browser blocks storage", async () => {
      vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
        throw new DOMException("Access is denied", "SecurityError")
      })
      const { container } = await mountSaved()
      await press(container)
      expect(widthOf(container)).toBe("88px")
      await press(container)
      expect(widthOf(container)).toBe("96px")
    })

    it("last until the page closes when there is no room left", async () => {
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("Full", "QuotaExceededError")
      })
      const { container } = await mountSaved()
      await press(container)
      expect(widthOf(container)).toBe("88px")
      // Something else is saved in another tab.
      window.dispatchEvent(new StorageEvent("storage", { key: "theme" }))
      await tick()
      expect(widthOf(container)).toBe("88px")
    })
  })
})
