/**
 * Rows, columns and the view menu's columns in another order. dnd-kit's own
 * moves need a layout, which jsdom has not: the preview tests drag with a mouse,
 * a finger and the keyboard. Here its events are sent by hand, to check what the
 * table makes of them.
 */
import { fireEvent, render, screen } from "@testing-library/svelte"
import { tick, type ComponentProps } from "svelte"
import { afterEach, describe, expect, it, vi } from "vitest"
import DataTableRowDragHandle from "#lib/components/niko-table/components/data-table-row-drag-handle.svelte"
import type { DataTableInstance } from "#lib/components/niko-table/types.js"
import ColumnDrag, { four, type Row } from "./fixtures/ColumnDrag.svelte"
import { drag } from "./fixtures/DragManager.svelte"
import RowDrag from "./fixtures/RowDrag.svelte"
import ViewDndMenu from "./fixtures/ViewDndMenu.svelte"
import { captured, fakeLayout, people, textOf } from "./helpers"

// What dnd-kit asks of a browser, and jsdom has not.
Object.assign(Document.prototype, {
  getAnimations: () => [],
  elementFromPoint: () => null,
})
Object.assign(Element.prototype, {
  getAnimations: () => [],
  scrollIntoView() {},
  setPointerCapture() {},
})

const over = async (source: string, target: string) => {
  drag.manager.monitor.dispatch("dragover", {
    operation: { source: { id: source }, target: { id: target } },
    preventDefault() {},
  } as never)
  await tick()
}
const end = async (canceled = false) => {
  drag.manager.monitor.dispatch("dragend", {
    operation: { source: null, target: null },
    canceled,
  } as never)
  await tick()
}
const status = () => drag.manager.dragOperation.status
/** Starts a drag with the keyboard, through dnd-kit's own way in. */
const pickUp = async (handle: HTMLElement) => {
  // After dnd-kit has found the handles.
  await screen.findByRole("status")
  handle.focus()
  await fireEvent.keyDown(handle, { key: " " })
  await expect.poll(() => status().dragging).toBe(true)
}
/** The page gets its keys again, and nobody hears of a drop. */
const expectFree = async () => {
  await expect.poll(() => status().idle).toBe(true)
  for (const key of [" ", "ArrowDown", "Enter", "Tab", "Escape"])
    expect(await fireEvent.keyDown(document.body, { key }), key).toBe(true)
  await expect
    .poll(() => screen.getByRole("status").textContent!.trim())
    .toBe("Move cancelled.")
}
const rowIds = (container: Element) =>
  [...container.querySelectorAll<HTMLElement>("tbody tr[data-row-id]")].map(
    row => row.dataset.rowId,
  )
const headIds = (container: Element) =>
  [...container.querySelectorAll<HTMLElement>("thead th")].map(
    head => head.dataset.colId,
  )

afterEach(() => vi.restoreAllMocks())

describe("rows", () => {
  function mount(props: Omit<ComponentProps<typeof RowDrag>, "api"> = {}) {
    const onReorder = vi.fn()
    const api = {} as NonNullable<ComponentProps<typeof RowDrag>["api"]>
    const view = render(RowDrag, { ...props, onReorder, api })
    const ids = () => api.data.map(person => person.id)
    return { ...view, api, ids, onReorder }
  }

  it("show the new order while dragging, and keep it on a drop", async () => {
    const { container, ids, onReorder } = mount()
    await over("p0", "p2")
    expect(rowIds(container)).toEqual(["p1", "p2", "p0", "p3"])
    expect(ids()).toEqual(["p0", "p1", "p2", "p3"])
    // Over the row that has made way: one place back.
    await over("p0", "p2")
    expect(rowIds(container)).toEqual(["p1", "p0", "p2", "p3"])
    await over("p0", "p2")
    await end()
    expect(ids()).toEqual(["p1", "p2", "p0", "p3"])
    expect(rowIds(container)).toEqual(["p1", "p2", "p0", "p3"])
    expect(onReorder).toHaveBeenCalledTimes(1)
    expect(onReorder.mock.calls[0]![0].map((row: { id: string }) => row.id)) //
      .toEqual(ids())
    expect(onReorder.mock.calls[0]![1]).toEqual({
      activeId: "p0",
      overId: "p2",
    })
  })

  it("go back when the drag is cancelled, or ends where it began", async () => {
    const { container, ids, onReorder } = mount()
    await over("p3", "p0")
    expect(rowIds(container)).toEqual(["p3", "p0", "p1", "p2"])
    await end(true)
    expect(rowIds(container)).toEqual(["p0", "p1", "p2", "p3"])
    await over("p3", "p2")
    await over("p3", "p2")
    await end()
    expect(ids()).toEqual(["p0", "p1", "p2", "p3"])
    expect(onReorder).not.toHaveBeenCalled()
  })

  it("move in the data by the row they are over, not by the place on screen", async () => {
    // Ages 20, 27, 34, 41: the filter leaves p1 and p3.
    const { ids, container } = mount({
      root: {
        columnFilters: [
          { id: "age", value: { operator: "in", value: ["27", "41"] } },
        ],
      } as never,
    })
    captured.table.setSorting([{ id: "name", desc: true }])
    await tick()
    expect(rowIds(container)).toEqual(["p3", "p1"])
    // The last on screen onto the first.
    await over("p1", "p3")
    await end()
    expect(ids()).toEqual(["p0", "p2", "p3", "p1"])
  })

  it("take what is open under them along", async () => {
    const { container } = mount({
      root: { initialState: { expanded: { p0: true } } },
    })
    await over("p0", "p2")
    const row = container.querySelector("[data-row-id=p0]")!
    expect(row.nextElementSibling!.textContent).toContain("About Person 00")
    expect(rowIds(container)).toEqual(["p1", "p2", "p0", "p3"])
  })

  it("land where they are shown when the data changes during the drag", async () => {
    const { api, container, ids, onReorder } = mount()
    await over("p0", "p3")
    // Two rows less: the place it was over is gone.
    api.data = people(3).slice(0, 2)
    await tick()
    expect(rowIds(container)).toEqual(["p1", "p0"])
    await end()
    expect(ids()).toEqual(["p1", "p0"])
    // And with the dragged row itself gone, nothing moves.
    onReorder.mockClear()
    await over("p1", "p0")
    api.data = people(4).filter(({ id }) => id !== "p1")
    await tick()
    await end()
    expect(ids()).toEqual(["p0", "p2", "p3"])
    expect(onReorder).not.toHaveBeenCalled()
  })

  it("leave the data alone when the table goes away during the drag", async () => {
    const { api, container, ids } = mount()
    await over("p0", "p2")
    api.isShown = false
    await tick()
    expect(ids()).toEqual(["p0", "p1", "p2", "p3"])
    api.isShown = true
    await tick()
    expect(rowIds(container)).toEqual(["p0", "p1", "p2", "p3"])
    await over("p0", "p1")
    await end()
    expect(ids()).toEqual(["p1", "p0", "p2", "p3"])
  })

  it("can be dragged only while they have a handle", async () => {
    const { api, container } = mount()
    const states = () =>
      [...drag.manager.registry.draggables].map(({ disabled }) => disabled)
    await tick()
    expect(states()).toEqual([false, false, false, false])
    api.hasHandles = false
    await tick()
    await tick()
    expect(states()).toEqual([true, true, true, true])
    // dnd-kit makes a button of a row without one.
    await new Promise(done => setTimeout(done, 50))
    expect(container.querySelector("tr[role=button]")).toBeNull()
    api.hasHandles = true
    await tick()
    await tick()
    expect(states()).toEqual([false, false, false, false])
  })

  it("keep their row in a long table while it is out of view", async () => {
    fakeLayout()
    const { container } = mount({ isLong: true, start: people(300) })
    await tick()
    const box = container.querySelector<HTMLElement>(
      "[data-slot=table-container]",
    )!
    const scroll = async (top: number) => {
      box.scrollTop = top
      await fireEvent.scroll(box)
      await tick()
    }
    await over("p0", "p1")
    expect(rowIds(container).slice(0, 2)).toEqual(["p1", "p0"])
    await scroll(200 * 40)
    await scroll(200 * 40)
    expect(rowIds(container)[0]).toBe("p0")
    expect(rowIds(container)).toContain("p200")
    expect(rowIds(container)).not.toContain("p100")
    const spacers = [
      ...container.querySelectorAll<HTMLElement>("tbody tr[aria-hidden] td"),
    ].map(cell => parseFloat(cell.style.height))
    expect(
      spacers.reduce((sum, height) => sum + height, 0) +
        rowIds(container).length * 40,
    ).toBe(300 * 40)
    await end(true)
    expect(rowIds(container)).not.toContain("p0")
  })

  it("move by an arrow key, and by one that comes before the first is shown", async () => {
    const { container, ids } = mount()
    const handle = screen.getAllByRole("button")[0]!
    await pickUp(handle)
    await fireEvent.keyDown(handle, { key: "ArrowDown" })
    await fireEvent.keyDown(handle, { key: "ArrowDown" })
    expect(rowIds(container)).toContain("p0")
    await fireEvent.keyDown(handle, { key: " " })
    expect(ids()).toEqual(["p1", "p2", "p0", "p3"])
  })

  it.each(["removed", "filtered out", "loading", "taken away"])(
    "end the drag of one that is %s, and give the keys back",
    async how => {
      const { api, ids, onReorder, rerender } = mount()
      const handle = screen.getAllByRole("button")[0]!
      await pickUp(handle)
      await fireEvent.keyDown(handle, { key: "ArrowDown" })
      const all = api.data
      if (how === "removed") api.data = all.slice(1)
      if (how === "filtered out") captured.table.setGlobalFilter("Person 02")
      if (how === "loading") await rerender({ root: { isLoading: true } })
      if (how === "taken away") api.hasTable = false
      await tick()
      await expectFree()
      // Those that come back are not dropped.
      api.data = all
      await tick()
      await fireEvent.keyDown(document.body, { key: " " })
      expect(ids()).toEqual(["p0", "p1", "p2", "p3"])
      expect(onReorder).not.toHaveBeenCalled()
    },
  )

  it("are read out by their place, also when one goes back to it fast", async () => {
    mount()
    await screen.findByRole("status")
    const send = async (name: "dragstart" | "dragover", target: string) => {
      const { draggables } = drag.manager.registry
      drag.manager.monitor.dispatch(name, {
        operation: {
          source: draggables.get("p0"),
          target: draggables.get(target),
        },
        preventDefault() {},
      } as never)
      await tick()
    }
    const said = () => screen.getByRole("status").textContent!.trim()
    await send("dragstart", "p0")
    // Over a row, and then over its own new place.
    await send("dragover", "p1")
    await send("dragover", "p0")
    await expect.poll(said, { timeout: 2000 }).toBe("Moved to position 2.")
    for (const target of ["p2", "p0", "p2", "p0"])
      await send("dragover", target)
    // Longer than dnd-kit waits before it speaks.
    await new Promise(done => setTimeout(done, 600))
    expect(said()).toBe("Moved to position 2.")
  })

  it("have a handle with a name, that says when it is used wrongly", () => {
    const { getAllByRole } = mount()
    expect(getAllByRole("button", { name: "Drag to reorder" })).toHaveLength(4)
    expect(() => render(DataTableRowDragHandle)).toThrow(
      "DataTableRowDragHandle must be used in a cell",
    )
  })
})

describe("columns", () => {
  function mount({
    order = [] as string[],
    ...props
  }: ComponentProps<typeof ColumnDrag> & { order?: string[] } = {}) {
    const onOrder = vi.fn()
    let table: DataTableInstance<Row> = undefined as never
    const view = render(ColumnDrag, {
      ...props,
      start: order,
      onOrder,
      onTable: (from: DataTableInstance<Row>) => (table = from),
    })
    return {
      ...view,
      onOrder,
      order: () => table.atoms.columnOrder.get(),
      last: () => onOrder.mock.lastCall?.[0],
    }
  }

  it("move with their cells while dragging, and stay on a drop", async () => {
    const { container, onOrder, last } = mount()
    await over("d", "a")
    expect(headIds(container)).toEqual(["d", "a", "b", "c"])
    expect(textOf(container.querySelector("tbody")!)).toBe("dabc")
    expect(onOrder).not.toHaveBeenCalled()
    await end()
    expect(last()).toEqual(["d", "a", "b", "c"])
    await over("d", "c")
    await end(true)
    expect(headIds(container)).toEqual(["d", "a", "b", "c"])
    expect(onOrder).toHaveBeenCalledTimes(1)
  })

  it("say nothing when they end where they began", async () => {
    const { onOrder } = mount()
    await over("b", "c")
    await over("b", "c")
    await end()
    expect(onOrder).not.toHaveBeenCalled()
  })

  it("end the drag of one that is hidden, and save no order for it", async () => {
    const { container, onOrder } = mount()
    const head = container.querySelector<HTMLElement>("[data-col-id=b]")!
    await pickUp(head)
    await fireEvent.keyDown(head, { key: "ArrowRight" })
    expect(headIds(container)).toEqual(["a", "c", "b", "d"])
    captured.table.getColumn("b")!.toggleVisibility(false)
    await tick()
    await expectFree()
    expect(headIds(container)).toEqual(["a", "c", "d"])
    expect(onOrder).not.toHaveBeenCalled()
  })

  it("leave a click on what is in a header alone", async () => {
    const { container } = mount()
    await screen.findByRole("status")
    const content =
      container.querySelector("[data-col-id=b]")!.firstElementChild!
    const press = async (target: Element, by: number) => {
      const at = (clientX: number) => ({
        clientX,
        pointerId: 1,
        isPrimary: true,
        button: 0,
        pointerType: "mouse",
        bubbles: true,
      })
      await fireEvent(target, new PointerEvent("pointerdown", at(100)))
      expect(status().idle, "just pressed").toBe(true)
      await fireEvent(target, new PointerEvent("pointermove", at(100 + by)))
      const isDragged = !status().idle
      await fireEvent(target, new PointerEvent("pointerup", at(100 + by)))
      await expect.poll(() => status().idle).toBe(true)
      return isDragged
    }
    const button = document.createElement("button")
    const input = document.createElement("input")
    content.append(button, input)
    expect(await press(button, 3)).toBe(false)
    expect(await press(button, 30)).toBe(true)
    // It selects text.
    expect(await press(input, 30)).toBe(false)
  })

  it("move without a bind: too", async () => {
    const { container } = mount({ isBound: false })
    await over("b", "a")
    await end()
    expect(headIds(container)).toEqual(["b", "a", "c", "d"])
  })

  it("move when the order leaves them out", async () => {
    const { last } = mount({ order: ["c", "b"] })
    await over("d", "c")
    await end()
    expect(last()).toEqual(["d", "c", "b", "a"])
  })

  it("move between the pinned ones, which stay put", async () => {
    const { container, onOrder } = mount({
      root: { initialState: { columnPinning: { start: ["a"], end: ["d"] } } },
    })
    await over("b", "a")
    await end()
    expect(onOrder).not.toHaveBeenCalled()
    const pinned = container.querySelector("[data-col-id=a]")!
    expect(pinned.hasAttribute("tabindex")).toBe(false)
    expect(pinned.hasAttribute("aria-roledescription")).toBe(false)
    await over("c", "b")
    await end()
    expect(headIds(container)).toEqual(["a", "c", "b", "d"])
  })

  it("keep a hidden column next to the one it was next to", async () => {
    const { container, last } = mount({
      root: { initialState: { columnVisibility: { b: false } } },
    })
    await over("a", "c")
    expect(headIds(container)).toEqual(["c", "a", "d"])
    await end()
    expect(last()).toEqual(["b", "c", "a", "d"])
  })

  it("leave the headers of groups alone", async () => {
    const { container } = mount({
      root: {
        columns: [
          { id: "ab", header: "AB", columns: four.slice(0, 2) },
          ...four.slice(2),
        ],
      },
    })
    const group = container.querySelector("[data-col-id=ab]")!
    expect(group.hasAttribute("tabindex")).toBe(false)
    expect(group.hasAttribute("aria-roledescription")).toBe(false)
    const head = container.querySelector("[data-col-id=a]")!
    expect(head.getAttribute("role")).toBe("columnheader")
    expect(head.getAttribute("tabindex")).toBe("0")
  })

  it("move in a table of the page's own", async () => {
    const { container } = mount({ isBound: false, isGiven: true })
    await over("d", "a")
    expect(headIds(container)).toEqual(["d", "a", "b", "c"])
    await end(true)
    expect(headIds(container)).toEqual(["a", "b", "c", "d"])
    await over("d", "a")
    await end()
    expect(headIds(container)).toEqual(["d", "a", "b", "c"])
  })
})

describe("DataTableViewDndMenu", () => {
  async function open(props: ComponentProps<typeof ViewDndMenu> = {}) {
    const onColumnVisibilityChange = vi.fn()
    const view = render(ViewDndMenu, {
      menu: { onColumnVisibilityChange },
      ...props,
    })
    await fireEvent.click(
      screen.getByRole(props.ownTrigger ? "button" : "combobox"),
    )
    await screen.findByPlaceholderText("Search columns...")
    return { ...view, onColumnVisibilityChange }
  }
  const grips = () =>
    screen
      .queryAllByRole("button", { name: /^Reorder/ })
      .map(button => button.getAttribute("aria-label"))
  const order = () => captured.table.atoms.columnOrder.get()

  it("has a named grip for each column", async () => {
    await open()
    expect(grips()).toEqual(["Reorder Name", "Reorder Age", "Reorder Id"])
    // Options of the menu's list, not a list in it.
    expect(screen.queryByRole("list")).toBeNull()
    expect(screen.queryByRole("listitem")).toBeNull()
  })

  it("shows and hides a column, and resets", async () => {
    const { onColumnVisibilityChange } = await open()
    await fireEvent.click(screen.getByRole("option", { name: "Age" }))
    expect(captured.table.getColumn("age")!.getIsVisible()).toBe(false)
    expect(onColumnVisibilityChange).toHaveBeenCalledWith("age", false)
    captured.table.setColumnOrder(["age"])
    await tick()
    expect(grips()[0]).toBe("Reorder Age")
    await fireEvent.click(
      screen.getByRole("button", { name: "Reset to defaults" }),
    )
    expect(order()).toEqual([])
  })

  it("opens from a button of your own", async () => {
    await open({ ownTrigger: true })
    expect(grips()).toHaveLength(3)
  })

  it("takes the grip away with the column that a search leaves out", async () => {
    await open()
    await fireEvent.input(screen.getByPlaceholderText("Search columns..."), {
      target: { value: "a" },
    })
    expect(grips()).toEqual(["Reorder Name", "Reorder Age"])
  })
})
