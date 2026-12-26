import { cleanup, fireEvent } from "@testing-library/vue"
import { afterEach, describe, expect, it, vi } from "vitest"
import { defineComponent, h, nextTick, ref } from "vue"
import { captured, mountTemplate } from "../helpers"
import { gridRows, mountGrid, rawOf, resolveCell, valid } from "./grid-helpers"
import {
  useDataGridContext,
  type DataGridContext,
} from "@/components/niko-table/grid/lib/use-data-grid-context"
import type { GridRow } from "@/components/niko-table/grid/types/grid-cell"

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

let context!: DataGridContext<GridRow>
const Probe = defineComponent({
  setup() {
    context = useDataGridContext()
    return () => h("i")
  },
})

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
      pieces: "<Capture />",
      root: `:config="{ enableFilters: true }"`,
    })
    await click("r0:a")
    captured.table.setGlobalFilter("a2")
    await nextTick()
    await nextTick()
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
    const { click, press } = mountGrid({
      pieces: "<Probe />",
      components: { Probe },
    })
    await click("r0:a")
    await click("r1:b", { shiftKey: true })
    expect(context.selectionBounds.value).toEqual({
      minRow: 0,
      maxRow: 1,
      minColIndex: 0,
      maxColIndex: 1,
    })
    await press("ArrowDown", { shiftKey: true })
    expect(context.selectionBounds.value?.maxRow).toBe(2)
    await press("Escape")
    expect(context.selectionBounds.value).toEqual({
      minRow: 2,
      maxRow: 2,
      minColIndex: 1,
      maxColIndex: 1,
    })
    await press("a", { ctrlKey: true })
    expect(context.selectionBounds.value?.minRow).toBe(0)
  })

  it("follows a drag, and a right-click inside keeps it", async () => {
    const { cell, click } = mountGrid({
      pieces: "<Probe />",
      components: { Probe },
    })
    document.elementFromPoint = () => cell("r2:b")
    await fireEvent.mouseDown(cell("r0:a"), { button: 0 })
    await fireEvent.mouseMove(window)
    await fireEvent.mouseUp(window)
    expect(context.selectionBounds.value?.maxRow).toBe(2)
    await click("r1:a", { button: 2 })
    expect(context.selectionBounds.value?.maxRow).toBe(2)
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
    await fireEvent.update(field, "xyz")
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
    await fireEvent.update(field, "にほん")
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
      const isAway = ref(false)
      const view = mountGrid({
        cell: `<GridTextCell v-if="!(isAway && row.id === 'r0')" :resolve-cell="resolveCell" />`,
        setup: () => ({ isAway }),
      })
      await view.click("r0:a")
      await view.press("h")
      await fireEvent.update(view.input("r0:a")!, "hello")
      await before?.(view.input("r0:a")!)
      const scrolled = vi
        .spyOn(Element.prototype, "scrollIntoView")
        .mockImplementation(() => {})
      isAway.value = true
      await nextTick()
      isAway.value = false
      await nextTick()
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
      pieces: "<Capture />",
      root: `:config="{ enableFilters: true }"`,
    })
    captured.table.setGlobalFilter("a")
    await nextTick()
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
  const setup = (rows: GridRow[], root = "") => {
    const view = mountGrid({
      rows,
      ids: ["n"],
      pieces: "<Probe /><Capture />",
      components: { Probe },
      root: `:config="{ enableSorting: true, enableFilters: true }" ${root}`,
      setup: () => ({
        childrenOf: (row: GridRow) =>
          row.id.includes(".")
            ? undefined
            : [0, 1].map(i => ({ id: `${row.id}.${i}`, n: valid(String(i)) })),
      }),
    })
    const expectRight = (count: number) => {
      const ids = captured.table.getRowModel().rows.map(row => row.id)
      expect(ids).toHaveLength(count)
      const places = ids.map((id, i) => [id, i] as const)
      for (const [id, i] of [...places, ...[...places].reverse()])
        expect(context.displayIndexOf(id)).toBe(i)
    }
    return { ...view, expectRight }
  }
  const numbers = Array.from({ length: 50 }, (_, i) => ({
    id: `r${i}`,
    // 7 and 50 share no factor: every value once, in a mixed order.
    n: valid(String((i * 7) % 50).padStart(2, "0")),
  }))

  it("follows a sort, and an edit made while sorted", async () => {
    const { expectRight, grid } = setup(numbers)
    expectRight(50)
    captured.table.getColumn("n")!.toggleSorting(true)
    await nextTick()
    expectRight(50)
    expect(context.displayIndexOf("r0")).toBe(49)
    grid.setCell("r0", "n", valid("99"))
    await nextTick()
    expectRight(50)
    expect(context.displayIndexOf("r0")).toBe(0)
  })

  it("knows no place for a row that is filtered out", async () => {
    const { expectRight } = setup(numbers)
    captured.table.setGlobalFilter("49")
    await nextTick()
    expectRight(1)
    expect(context.displayIndexOf("r0")).toBeUndefined()
    expect(context.displayIndexOf("gone")).toBeUndefined()
  })

  it("finds sub-rows, and parents whose sub-rows a sort moved", async () => {
    const { expectRight } = setup(
      numbers.slice(0, 3),
      `:get-sub-rows="childrenOf" :options="{ enableExpanding: true }"`,
    )
    captured.table.toggleAllRowsExpanded(true)
    await nextTick()
    expectRight(9)
    captured.table.getColumn("n")!.toggleSorting(true)
    await nextTick()
    expectRight(9)
    captured.table.toggleAllRowsExpanded(false)
    await nextTick()
    expectRight(3)
    expect(context.displayIndexOf("r1.1")).toBeUndefined()
  })
})

it("asks for the shortcuts with ? only when someone listens", async () => {
  const { click, press, input } = mountGrid()
  await click("r0:a")
  await press("?")
  expect(input("r0:a")!.value).toBe("?")
  cleanup()

  const onRequest = vi.fn()
  const listened = mountGrid({
    gridAttrs: `@request-shortcuts="onRequest"`,
    setup: () => ({ onRequest }),
  })
  await listened.click("r0:a")
  await listened.press("?")
  expect(onRequest).toHaveBeenCalledTimes(1)
  expect(listened.grid.editingCell).toBe(null)
})

it("says what is wrong when a piece is outside of DataGrid", () => {
  vi.spyOn(console, "warn").mockImplementation(() => {})
  expect(() => mountTemplate("<Probe />", undefined, { Probe })).toThrow(
    /must be used within DataGrid/,
  )
})
