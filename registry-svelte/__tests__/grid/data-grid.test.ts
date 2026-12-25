import { fireEvent, render } from "@testing-library/svelte"
import { flushSync, tick } from "svelte"
import { afterEach, describe, expect, it, vi } from "vitest"
import GridPlain from "../fixtures/GridPlain.svelte"
import GridProbe from "../fixtures/GridProbe.svelte"
import { box } from "../state.svelte"
import {
  gridRows,
  mountGrid,
  piece,
  probe,
  rawOf,
  resolveCell,
  type,
  valid,
  type MountGridOptions,
} from "./grid-helpers"
import type { GridRow } from "#lib/components/niko-table/grid/types/grid-cell.js"

afterEach(() => void vi.restoreAllMocks())

describe("the active cell", () => {
  it("follows clicks and arrow keys, and holds the browser's focus", async () => {
    const { click, press, active, cell } = mountGrid()
    await click("r0:a")
    expect(active()).toBe("r0:a")
    await press("ArrowDown")
    await press("ArrowRight")
    expect(active()).toBe("r1:b")
    expect(cell("r1:b").contains(document.activeElement)).toBe(true)
    expect(
      document.querySelectorAll("[data-grid-outline=active]"),
    ).toHaveLength(1)
    await press("ArrowRight")
    expect(active()).toBe("r1:b")
  })

  it("goes to the ends with Home, End and Ctrl/Cmd", async () => {
    const { click, press, active } = mountGrid()
    await click("r1:b")
    await press("Home")
    expect(active()).toBe("r1:a")
    await press("End")
    expect(active()).toBe("r1:b")
    await press("Home", { ctrlKey: true })
    expect(active()).toBe("r0:a")
    await press("End", { metaKey: true })
    expect(active()).toBe("r2:b")
    await press("PageUp")
    expect(active()).toBe("r0:b")
  })

  it("jumps to the edge of the filled cells with Ctrl+Arrow", async () => {
    const rows = gridRows(6)
    rows[3] = { ...rows[3]!, a: resolveCell("a", "") }
    const { click, press, active } = mountGrid({ rows })
    await click("r0:a")
    await press("ArrowDown", { ctrlKey: true })
    expect(active()).toBe("r2:a")
    await press("ArrowDown", { ctrlKey: true })
    expect(active()).toBe("r4:a")
    await press("ArrowDown", { ctrlKey: true })
    expect(active()).toBe("r5:a")
  })

  it("is let go by a click elsewhere, but not in a menu", async () => {
    const { click, active } = mountGrid()
    const menu = document.createElement("div")
    menu.setAttribute("role", "menu")
    document.body.append(menu)
    await click("r0:a")
    await fireEvent.mouseDown(menu)
    expect(active()).toBe("r0:a")
    await fireEvent.mouseDown(document.body)
    expect(active()).toBe(null)
    menu.remove()
  })

  it("is let go when its row is filtered out", async () => {
    const { click, active } = mountGrid({
      root: { config: { enableFilters: true } },
    })
    await click("r0:a")
    probe.table.table.setGlobalFilter("a2")
    await tick()
    expect(active()).toBe(null)
  })

  it("scrolls to a row whose id has quotes and backslashes", async () => {
    const { grid } = mountGrid({ rows: [{ id: 'a"b\\c' }] })
    const found = vi.spyOn(Element.prototype, "querySelector")
    grid.selectCell({ rowId: 'a"b\\c', columnId: "a" })
    await new Promise(done => setTimeout(done, 40))
    const at = found.mock.calls.findIndex(([s]) => s.startsWith("[data-cell="))
    expect(at).toBeGreaterThan(-1)
    expect(found.mock.results[at]!.value).not.toBeNull()
  })
})

describe("the selection", () => {
  it("grows with Shift, by mouse and by keyboard", async () => {
    const { click, press } = mountGrid()
    await click("r0:a")
    await click("r1:b", { shiftKey: true })
    expect(probe.grid.selectionBounds).toEqual({
      minRow: 0,
      maxRow: 1,
      minColIndex: 0,
      maxColIndex: 1,
    })
    await press("ArrowDown", { shiftKey: true })
    expect(probe.grid.selectionBounds?.maxRow).toBe(2)
    await press("Escape")
    expect(probe.grid.selectionBounds).toEqual({
      minRow: 2,
      maxRow: 2,
      minColIndex: 1,
      maxColIndex: 1,
    })
    await press("a", { ctrlKey: true })
    expect(probe.grid.selectionBounds?.minRow).toBe(0)
  })

  it("follows a drag, and a right-click inside keeps it", async () => {
    const { cell, click } = mountGrid()
    document.elementFromPoint = () => cell("r2:b")
    await fireEvent.mouseDown(cell("r0:a"), { button: 0 })
    await fireEvent.mouseMove(window)
    await fireEvent.mouseUp(window)
    expect(probe.grid.selectionBounds?.maxRow).toBe(2)
    await click("r1:a", { button: 2 })
    expect(probe.grid.selectionBounds?.maxRow).toBe(2)
  })

  it("is emptied by Delete, as one undo step", async () => {
    const { click, press, grid, text } = mountGrid()
    await click("r0:a")
    await click("r1:b", { shiftKey: true })
    await press("Delete")
    expect([text("r0:a"), text("r1:b"), text("r2:a")]).toEqual(["", "", "a2"])
    await press("z", { ctrlKey: true })
    expect(rawOf(grid.rows[1], "b")).toBe("b1")
    expect(grid.canUndo).toBe(false)
    await press("z", { ctrlKey: true, shiftKey: true })
    expect(rawOf(grid.rows[1], "b")).toBe("")
  })

  it("compares whole cells: a stale value under the same text goes too", async () => {
    const { click, press, grid } = mountGrid({
      rows: [
        {
          id: "r0",
          a: { raw: "", value: "old", status: "empty", error: "Required" },
        },
      ],
    })
    await click("r0:a")
    await press("Delete")
    expect(grid.rows[0]!.a).toEqual({ raw: "", value: null, status: "empty" })
  })

  it("makes no undo step for a Delete on cells that are empty", async () => {
    const { click, press, grid } = mountGrid({ rows: [{ id: "r0" }] })
    await click("r0:a")
    await press("Delete")
    expect(grid.canUndo).toBe(false)
  })
})

describe("editing", () => {
  it("starts with a key, saves with Enter and goes down", async () => {
    const { click, press, input, active, text } = mountGrid()
    await click("r0:a")
    await press("x")
    const field = input("r0:a")!
    expect(field.value).toBe("x")
    expect(document.activeElement).toBe(field)
    await type(field, "xyz")
    await fireEvent.keyDown(field, { key: "Enter" })
    expect(text("r0:a")).toBe("xyz")
    expect(active()).toBe("r1:a")
  })

  it("goes with Tab to the next cell, and wraps to the next row", async () => {
    const { edit, click, input, active } = mountGrid()
    await click("r0:b")
    await edit("r0:b")
    await fireEvent.keyDown(input("r0:b")!, { key: "Tab" })
    expect(active()).toBe("r1:a")
    await click("r0:a")
    await edit("r0:a")
    await fireEvent.keyDown(input("r0:a")!, { key: "Tab", shiftKey: true })
    expect(active()).toBe("r0:a")
  })

  it("fills the selection with Ctrl+Enter", async () => {
    const { click, press, input, grid } = mountGrid()
    await click("r0:a")
    await click("r2:a", { shiftKey: true })
    await press("7")
    await fireEvent.keyDown(input("r2:a")!, { key: "Enter", ctrlKey: true })
    expect(grid.rows.map(row => rawOf(row, "a"))).toEqual(["7", "7", "7"])
  })

  it("leaves Enter to a text being composed", async () => {
    const { click, press, input, grid } = mountGrid()
    await click("r0:a")
    await press("x")
    const field = input("r0:a")!
    await type(field, "にほん")
    await fireEvent.keyDown(field, { key: "Enter", isComposing: true })
    await fireEvent.keyDown(field, { key: "Enter", keyCode: 229 })
    expect(rawOf(grid.rows[0], "a")).toBe("a0")
    await fireEvent.keyDown(field, { key: "Enter", keyCode: 13 })
    expect(rawOf(grid.rows[0], "a")).toBe("にほん")
  })

  it("is no undo step when the text is the same", async () => {
    const { edit, input, grid } = mountGrid()
    await edit("r0:a")
    await fireEvent.blur(input("r0:a")!)
    expect(grid.canUndo).toBe(false)
    expect(grid.editingCell).toBe(null)
  })

  it("puts the caret where one clicks in the open editor", async () => {
    const { edit, input, grid } = mountGrid()
    await edit("r0:a")
    await fireEvent.mouseDown(input("r0:a")!)
    await fireEvent.mouseUp(window)
    expect(grid.editingCell).not.toBe(null)
  })

  describe("when its row scrolls out of view", () => {
    async function editAndLeave(before?: (input: HTMLInputElement) => unknown) {
      const isAway = box(false)
      const view = mountGrid({
        hasCell: id => !(isAway.value && id === "r0"),
      })
      await view.click("r0:a")
      await view.press("h")
      await type(view.input("r0:a")!, "hello")
      await before?.(view.input("r0:a")!)
      const scrolled = vi
        .spyOn(Element.prototype, "scrollIntoView")
        .mockImplementation(() => {})
      isAway.value = true
      await tick()
      isAway.value = false
      await tick()
      expect(scrolled).not.toHaveBeenCalled()
      return view
    }

    it("saves what was typed, as one undo step", async () => {
      const { grid, text, input } = await editAndLeave()
      expect(text("r0:a")).toBe("hello")
      expect(input("r0:a")).toBeNull()
      expect(grid.editingCell).toBeNull()
      grid.undo()
      expect(rawOf(grid.rows[0], "a")).toBe("a0")
    })

    it("does not bring back what Escape threw away", async () => {
      const { grid } = await editAndLeave(input =>
        fireEvent.keyDown(input, { key: "Escape" }),
      )
      expect(rawOf(grid.rows[0], "a")).toBe("a0")
      expect(grid.canUndo).toBe(false)
    })
  })
})

describe("Tab at the last cell", () => {
  it("adds a row", async () => {
    const { click, press, grid, active } = mountGrid({ rows: gridRows(2) })
    await click("r1:b")
    await press("Tab")
    expect(grid.rows).toHaveLength(3)
    expect(active()).toBe(`${grid.rows[2]!.id}:a`)
  })

  it("adds none under a filter, also when every row matches", async () => {
    const { click, press, grid, active } = mountGrid({
      rows: gridRows(2),
      root: { config: { enableFilters: true } },
    })
    probe.table.table.setGlobalFilter("a")
    await tick()
    await click("r1:b")
    await press("Tab")
    expect(grid.rows).toHaveLength(2)
    expect(active()).toBe("r1:b")
  })
})

describe("keys that type", () => {
  it.each([
    ["AltGr @", { key: "@", ctrlKey: true, altKey: true }],
    ["AltGr €", { key: "€", ctrlKey: true, altKey: true }],
    ["Option ø", { key: "ø", altKey: true }],
    ["Shift+A", { key: "A", shiftKey: true }],
  ])("%s opens the editor with it", async (_name, { key, ...init }) => {
    const { click, press, grid } = mountGrid()
    await click("r0:a")
    await press(key, init)
    expect(grid.editSeed).toBe(key)
  })

  it.each([
    ["Ctrl+B", { key: "b", ctrlKey: true }],
    ["Cmd+B", { key: "b", metaKey: true }],
    ["Alt+F", { key: "f", altKey: true }],
    ["Ctrl+Alt+T", { key: "t", ctrlKey: true, altKey: true }],
    ["Alt+2", { key: "2", altKey: true }],
  ])("%s does not", async (_name, { key, ...init }) => {
    const { click, press, grid } = mountGrid()
    await click("r0:a")
    await press(key, init)
    expect(grid.editingCell).toBe(null)
  })

  it("Space opens the editor with the text there is", async () => {
    const { click, press, input } = mountGrid()
    await click("r0:a")
    await press(" ")
    expect(input("r0:a")!.value).toBe("a0")
  })
})

describe("the place of a row", () => {
  const setup = (rows: GridRow[], root: MountGridOptions["root"] = {}) => {
    const view = mountGrid({
      rows,
      ids: ["n"],
      root: { config: { enableSorting: true, enableFilters: true }, ...root },
    })
    const expectRight = (count: number) => {
      const ids = probe.table.table.getRowModel().rows.map(row => row.id)
      expect(ids).toHaveLength(count)
      const places = ids.map((id, i) => [id, i] as const)
      for (const [id, i] of [...places, ...[...places].reverse()])
        expect(probe.grid.displayIndexOf(id)).toBe(i)
    }
    return { ...view, expectRight }
  }
  const childrenOf = (row: GridRow) =>
    row.id.includes(".")
      ? undefined
      : [0, 1].map(i => ({ id: `${row.id}.${i}`, n: valid(String(i)) }))
  const numbers = Array.from({ length: 50 }, (_, i) => ({
    id: `r${i}`,
    // 7 and 50 share no factor: every value once, in a mixed order.
    n: valid(String((i * 7) % 50).padStart(2, "0")),
  }))

  it("follows a sort, and an edit made while sorted", async () => {
    const { expectRight, grid } = setup(numbers)
    expectRight(50)
    probe.table.table.getColumn("n")!.toggleSorting(true)
    await tick()
    expectRight(50)
    expect(probe.grid.displayIndexOf("r0")).toBe(49)
    grid.setCell("r0", "n", valid("99"))
    await tick()
    expectRight(50)
    expect(probe.grid.displayIndexOf("r0")).toBe(0)
  })

  it("knows no place for a row that is filtered out", async () => {
    const { expectRight } = setup(numbers)
    probe.table.table.setGlobalFilter("49")
    await tick()
    expectRight(1)
    expect(probe.grid.displayIndexOf("r0")).toBeUndefined()
    expect(probe.grid.displayIndexOf("gone")).toBeUndefined()
  })

  it("finds sub-rows, and parents whose sub-rows a sort moved", async () => {
    const { expectRight } = setup(numbers.slice(0, 3), {
      getSubRows: childrenOf,
      options: { enableExpanding: true },
    })
    probe.table.table.toggleAllRowsExpanded(true)
    await tick()
    expectRight(9)
    probe.table.table.getColumn("n")!.toggleSorting(true)
    await tick()
    expectRight(9)
    probe.table.table.toggleAllRowsExpanded(false)
    await tick()
    expectRight(3)
    expect(probe.grid.displayIndexOf("r1.1")).toBeUndefined()
  })
})

it("asks for the shortcuts with ? only when someone listens", async () => {
  const { click, press, input, unmount } = mountGrid()
  await click("r0:a")
  await press("?")
  expect(input("r0:a")!.value).toBe("?")
  unmount()

  const onRequestShortcuts = vi.fn()
  const listened = mountGrid({ onRequestShortcuts })
  await listened.click("r0:a")
  await listened.press("?")
  expect(onRequestShortcuts).toHaveBeenCalledTimes(1)
  expect(listened.grid.editingCell).toBe(null)
})

it("says what is wrong when a piece is outside of DataGrid", () => {
  expect(() => render(GridProbe)).toThrow(/must be used within DataGrid/)
})

describe("the focus", () => {
  const isIn = (element: HTMLElement) =>
    element.contains(document.activeElement)

  it("comes back to the cell when its editor closes", async () => {
    const { click, press, input, cell } = mountGrid()
    await click("r1:a")
    await press("F2")
    expect(document.activeElement).toBe(input("r1:a"))
    await fireEvent.keyDown(input("r1:a")!, { key: "Escape" })
    expect(cell("r1:a").querySelector("button")).toBe(document.activeElement)
  })

  it("stays on the control when one clicks beside it", async () => {
    // The browser would give it to the scroll box around the table.
    const { cell } = mountGrid()
    for (const _ of [1, 2]) {
      expect(await fireEvent.mouseDown(cell("r1:a"), { button: 0 })).toBe(false)
      expect(cell("r1:a").querySelector("button")).toBe(document.activeElement)
      ;(document.activeElement as HTMLElement).blur()
    }
    const button = cell("r2:a").querySelector("button")!
    expect(await fireEvent.mouseDown(button, { button: 0 })).toBe(true)
  })

  it("is on the grid after a click in a cell without a control", async () => {
    const { click, press, root, active } = mountGrid({ cell: piece(GridPlain) })
    await click("r1:a")
    expect(document.activeElement).toBe(root())
    await press("ArrowDown")
    expect(active()).toBe("r2:a")
  })

  it("goes where a click takes it out of the editor", async () => {
    const { edit, input, cell, root, text } = mountGrid()
    const search = document.createElement("input")
    root().prepend(search)
    await edit("r0:a")
    await type(input("r0:a")!, "new")
    search.focus()
    await tick()
    expect(text("r0:a")).toBe("new")
    expect(document.activeElement).toBe(search)
    // Once: the next editor gives it back again.
    await edit("r0:a")
    await fireEvent.keyDown(input("r0:a")!, { key: "Escape" })
    expect(isIn(cell("r0:a"))).toBe(true)
  })

  it("stays in a cell whose row is drawn again somewhere else", async () => {
    const { click, press, input, cell, text } = mountGrid({
      root: { config: { enableSorting: true } },
    })
    await click("r0:a")
    await press("x")
    await type(input("r0:a")!, "x9")
    probe.table.table.getColumn("a")!.toggleSorting(true)
    await tick()
    await tick()
    // Browsers blur an input that moves in the page, jsdom does not.
    const open = input("r0:a")
    if (open) await fireEvent.blur(open)
    expect(text("r0:a")).toBe("x9")
    expect(isIn(cell("r0:a"))).toBe(true)
  })

  it("starts at the first cell, and Tab goes past a grid nobody is in", async () => {
    const { root, active } = mountGrid()
    root().focus()
    const wentOn = await fireEvent.keyDown(root(), { key: "Tab" })
    expect([wentOn, active()]).toEqual([true, null])
    await fireEvent.keyDown(root(), { key: "ArrowDown" })
    expect(active()).toBe("r0:a")
  })
})

describe("an edit", () => {
  it("stays as typed when a new value arrives", async () => {
    const { click, press, input, grid } = mountGrid()
    await click("r0:a")
    await press("x")
    await type(input("r0:a")!, "mine")
    grid.setCell("r0", "a", valid("theirs"))
    await tick()
    expect(input("r0:a")!.value).toBe("mine")
    await fireEvent.keyDown(input("r0:a")!, { key: "Enter" })
    expect(rawOf(grid.rows[0], "a")).toBe("mine")
  })

  it("does not take back a new value when nothing was typed", async () => {
    const { edit, input, grid } = mountGrid()
    await edit("r0:a")
    grid.setCell("r0", "a", valid("theirs"))
    await tick()
    await fireEvent.blur(input("r0:a")!)
    expect(rawOf(grid.rows[0], "a")).toBe("theirs")
  })

  it("is saved when its row is filtered out", async () => {
    const { click, press, input, grid } = mountGrid({
      root: { config: { enableFilters: true } },
    })
    await click("r0:a")
    await press("x")
    await type(input("r0:a")!, "typed")
    probe.table.table.setGlobalFilter("a2")
    await tick()
    await tick()
    expect(rawOf(grid.rows[0], "a")).toBe("typed")
    expect(grid.editingCell).toBe(null)
  })
})

describe("for a screen reader", () => {
  it("the table is the grid, and its cells say they are selected", async () => {
    const { container, click, press } = mountGrid()
    const selected = () =>
      [...container.querySelectorAll("td[aria-selected=true]")].map(
        td => td.querySelector<HTMLElement>("[data-cell]")!.dataset.cell,
      )
    const table = container.querySelector("table")!
    expect(table.getAttribute("role")).toBe("grid")
    expect(table.getAttribute("aria-multiselectable")).toBe("true")
    expect(selected()).toEqual([])
    await click("r0:a")
    await press("ArrowDown", { shiftKey: true })
    expect(selected()).toEqual(["r0:a", "r1:a"])
    await fireEvent.mouseDown(document.body)
    expect(selected()).toEqual([])
  })

  it("a wrong cell says so", async () => {
    const { cell, grid } = mountGrid()
    const says = () => cell("r0:a").closest("td")!.getAttribute("aria-invalid")
    expect(says()).toBe(null)
    grid.setCell("r0", "a", { raw: "x", value: null, status: "invalid" })
    await tick()
    expect(says()).toBe("true")
  })
})

it("leaves no listener behind", async () => {
  const added = new Map<unknown, string>()
  const real = window.addEventListener
  vi.spyOn(window, "addEventListener").mockImplementation(
    (name: string, listener: unknown, options?: unknown) => {
      added.set(listener, name)
      real.call(window, name, listener as EventListener, options as boolean)
    },
  )
  const off = vi.spyOn(window, "removeEventListener")
  const { cell, grid, unmount } = mountGrid()
  const rows = grid.rows
  await fireEvent.mouseDown(cell("r0:a"), { button: 0 })
  unmount()
  flushSync()
  for (const [listener] of off.mock.calls.map(call => [call[1]] as const))
    added.delete(listener)
  // The drag's two go with their signal.
  expect([...added.values()].sort()).toEqual(["mousemove", "mouseup"])
  await fireEvent.mouseMove(window, { clientX: 5 })
  expect(grid.rows).toBe(rows)
})
