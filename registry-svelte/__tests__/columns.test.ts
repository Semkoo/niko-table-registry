import { fireEvent, render } from "@testing-library/svelte"
import type { ColumnSizingState } from "@tanstack/svelte-table"
import { tick } from "svelte"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { DataTableColumns } from "#lib/components/niko-table/types.js"
import Sized from "./fixtures/Sized.svelte"
import Table from "./fixtures/Table.svelte"
import { columns, people, type Person } from "./helpers"
import { box } from "./state.svelte"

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

describe("resizing", () => {
  const sized: DataTableColumns<Person> = [
    { accessorKey: "name", header: "Name", size: 100 },
    { accessorKey: "age", header: "Age", size: 80, maxSize: 200 },
    { id: "actions", size: 60, enableResizing: false, cell: () => "…" },
  ]
  const mountSized = (
    from: DataTableColumns<Person> = sized,
    start: ColumnSizingState = {},
    withTitles = false,
  ) => {
    const sizing = box(start)
    return {
      ...render(Sized, { columns: from, sizing, withTitles }),
      sizing,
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
      true,
    )
    await tick()
    // 5 letters of 20px, 28px around them and 24px for the sort button.
    expect(headerOf(container, "age").style.width).toBe("152px")
    expect(headerOf(container, "age").className).toContain("truncate")
  })
})
