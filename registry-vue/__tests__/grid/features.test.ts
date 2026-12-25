import { cleanup, fireEvent, screen, within } from "@testing-library/vue"
import { afterEach, describe, expect, it, vi } from "vitest"
import { defineComponent, h, nextTick } from "vue"
import {
  gridRows,
  mountGrid,
  rawOf,
  resolveCell,
  valid,
  type MountGridOptions,
} from "./grid-helpers"
import DataTableRowContextMenuSlot from "@/components/niko-table/components/DataTableRowContextMenuSlot.vue"
import DataGridAddRows from "@/components/niko-table/grid/components/DataGridAddRows.vue"
import DataGridClearAll from "@/components/niko-table/grid/components/DataGridClearAll.vue"
import DataGridClipboard from "@/components/niko-table/grid/components/DataGridClipboard.vue"
import DataGridCrossHighlight from "@/components/niko-table/grid/components/DataGridCrossHighlight.vue"
import DataGridFillHandle from "@/components/niko-table/grid/components/DataGridFillHandle.vue"
import DataGridMove from "@/components/niko-table/grid/components/DataGridMove.vue"
import DataGridRedo from "@/components/niko-table/grid/components/DataGridRedo.vue"
import DataGridRowReorder from "@/components/niko-table/grid/components/DataGridRowReorder.vue"
import DataGridShortcutsButton from "@/components/niko-table/grid/components/DataGridShortcutsButton.vue"
import DataGridStatusBar from "@/components/niko-table/grid/components/DataGridStatusBar.vue"
import DataGridUndo from "@/components/niko-table/grid/components/DataGridUndo.vue"
import GridRowMenu from "@/components/niko-table/grid/components/GridRowMenu.vue"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import { useDataGridRowReorder } from "@/components/niko-table/grid/lib/use-data-grid-context"

let activeCell!: ReturnType<typeof useDataTable>["activeCell"]
const Active = defineComponent({
  setup() {
    activeCell = useDataTable().activeCell
    return () => null
  },
})

const Grip = defineComponent({
  props: { rowId: { type: String, required: true } },
  setup(props) {
    const reorder = useDataGridRowReorder()
    return () =>
      h("i", {
        "data-grip": props.rowId,
        onMousedown: (event: MouseEvent) =>
          reorder?.startRowReorder(event, props.rowId),
      })
  },
})

const components = {
  DataGridAddRows,
  DataGridClearAll,
  DataGridClipboard,
  DataGridCrossHighlight,
  DataGridFillHandle,
  DataGridMove,
  DataGridRedo,
  DataGridRowReorder,
  DataGridShortcutsButton,
  DataGridStatusBar,
  DataGridUndo,
  DataTableRowContextMenuSlot,
  GridRowMenu,
  Grip,
}
const mount = (pieces: string, options: MountGridOptions = {}) =>
  mountGrid({ pieces, components, ...options })

/** A copy, cut or paste as the browser sends it, on the active cell. */
async function clipboard(type: "copy" | "cut" | "paste", text = "") {
  const event = new Event(type, { bubbles: true, cancelable: true })
  let written: string | undefined
  Object.assign(event, {
    clipboardData: {
      getData: () => text,
      setData: (_type: string, value: string) => {
        written = value
      },
    },
  })
  ;(document.activeElement ?? document.body).dispatchEvent(event)
  await nextTick()
  return written
}
const outlines = (container: Element, kind: string) =>
  [
    ...container.querySelectorAll<HTMLElement>(`[data-grid-outline=${kind}]`),
  ].map(el => el.closest<HTMLElement>("[data-cell]")!.dataset.cell)

const table = (grid: { rows: ReturnType<typeof gridRows> }) =>
  grid.rows.map(row => `${rawOf(row, "a") ?? ""} ${rawOf(row, "b") ?? ""}`)

/** Drags from an element to the cell `to`. */
async function drag(from: Element, to: HTMLElement, init: MouseEventInit = {}) {
  document.elementFromPoint = () => to
  await fireEvent.mouseDown(from, { button: 0 })
  await fireEvent.mouseMove(window, init)
  await fireEvent.mouseUp(window, init)
}

const clipboardPiece = `<DataGridClipboard :resolve-cell="resolveCell" />`

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe("copy and paste", () => {
  it("copies the selection as a spreadsheet does, with an outline", async () => {
    const { click, press, container } = mount(clipboardPiece)
    await click("r0:a")
    await click("r1:b", { shiftKey: true })
    expect(await clipboard("copy")).toBe("a0\tb0\na1\tb1\n")
    expect(outlines(container, "copy")).toHaveLength(4)
    await press("Escape")
    expect(outlines(container, "copy")).toHaveLength(0)
  })

  it("cuts in one undo step", async () => {
    const { click, grid } = mount(clipboardPiece)
    await click("r0:a")
    expect(await clipboard("cut")).toBe("a0\n")
    expect(rawOf(grid.rows[0], "a")).toBe("")
    grid.undo()
    expect(rawOf(grid.rows[0], "a")).toBe("a0")
  })

  it("pastes a block, and adds the rows it needs", async () => {
    const { click, grid } = mount(clipboardPiece)
    await click("r2:a")
    await clipboard("paste", "1\t2\r\n3\t4\r\n")
    expect(table(grid)).toEqual(["a0 b0", "a1 b1", "1 2", "3 4"])
  })

  it("leaves out what does not fit to the right", async () => {
    const { click, grid } = mount(clipboardPiece)
    await click("r0:b")
    await clipboard("paste", "1\t2")
    expect(table(grid)[0]).toBe("a0 1")
  })

  it("repeats the copied cells over a bigger selection", async () => {
    const { click, grid } = mount(clipboardPiece, { rows: gridRows(4) })
    await click("r0:a")
    await click("r3:a", { shiftKey: true })
    await clipboard("paste", "x\ny")
    expect(grid.rows.map(row => rawOf(row, "a"))).toEqual(["x", "y", "x", "y"])
  })

  it("leaves a search box inside the grid its own clipboard", async () => {
    const { click, grid, container } = mount(
      `${clipboardPiece}<input aria-label="Search" />`,
    )
    await click("r0:a")
    container.querySelector<HTMLElement>("[aria-label=Search]")!.focus()
    await clipboard("paste", "hello")
    await clipboard("cut")
    expect(rawOf(grid.rows[0], "a")).toBe("a0")
  })

  it("leaves other fields, and an open editor, their own clipboard", async () => {
    const { click, press, input, grid } = mount(clipboardPiece)
    await click("r0:a")
    await press("x")
    await clipboard("paste", "1")
    expect(rawOf(grid.rows[0], "a")).toBe("a0")
    await fireEvent.keyDown(input("r0:a")!, { key: "Escape" })
    const other = document.createElement("input")
    document.body.append(other)
    other.focus()
    await clipboard("paste", "1")
    expect(rawOf(grid.rows[0], "a")).toBe("a0")
    other.remove()
  })

  it("does not paste without resolveCell", async () => {
    const { click, grid } = mount("<DataGridClipboard />")
    await click("r0:a")
    await clipboard("paste", "1")
    expect(rawOf(grid.rows[0], "a")).toBe("a0")
    expect(await clipboard("copy")).toBe("a0\n")
  })
})

describe("the fill handle", () => {
  const handle = () => screen.getByLabelText(/^Fill handle/)

  it("repeats the selected cells down", async () => {
    const { click, cell, grid } = mount("<DataGridFillHandle />", {
      rows: gridRows(5),
    })
    await click("r0:a")
    await click("r1:a", { shiftKey: true })
    await drag(handle(), cell("r4:a"))
    expect(grid.rows.map(row => rawOf(row, "a"))).toEqual([
      "a0",
      "a1",
      "a0",
      "a1",
      "a0",
    ])
    grid.undo()
    expect(rawOf(grid.rows[2], "a")).toBe("a2")
  })

  it("repeats them up and to the side", async () => {
    const { click, cell, grid } = mount("<DataGridFillHandle />")
    await click("r2:a")
    await drag(handle(), cell("r0:a"))
    expect(grid.rows.map(row => rawOf(row, "a"))).toEqual(["a2", "a2", "a2"])
    await click("r0:a")
    await drag(handle(), cell("r0:b"))
    expect(rawOf(grid.rows[0], "b")).toBe("a2")
  })

  it("fills down to the last row with a double click", async () => {
    const { click, grid } = mount("<DataGridFillHandle />")
    await click("r0:a")
    await fireEvent.dblClick(handle())
    expect(grid.rows.map(row => rawOf(row, "a"))).toEqual(["a0", "a0", "a0"])
    expect(grid.editingCell).toBe(null)
  })
})

describe("moving cells by their border", () => {
  const grip = (el: HTMLElement) => el.querySelector("[data-grid-grip]")!

  it("moves them, and empties where they were", async () => {
    const { click, cell, grid } = mount("<DataGridMove />")
    await click("r0:a")
    await drag(grip(cell("r0:a")), cell("r1:b"))
    expect(table(grid)).toEqual([" b0", "a1 a0", "a2 b2"])
    grid.undo()
    expect(table(grid)).toEqual(["a0 b0", "a1 b1", "a2 b2"])
  })

  it("copies them with Ctrl, and moves onto themselves", async () => {
    const { click, cell, grid } = mount("<DataGridMove />")
    await click("r0:a")
    await click("r1:a", { shiftKey: true })
    await drag(grip(cell("r0:a")), cell("r1:a"))
    expect(table(grid)).toEqual([" b0", "a0 b1", "a1 b2"])
    await drag(grip(cell("r1:a")), cell("r1:b"), { ctrlKey: true })
    expect(table(grid)).toEqual([" b0", "a0 a0", "a1 a1"])
  })
})

describe("moving rows", () => {
  it("puts the row where the line is", async () => {
    const { container, grid } = mount("<DataGridRowReorder />", {
      cell: `<Grip :row-id="row.id" />`,
    })
    ;[...container.querySelectorAll("tr[data-row-id]")].forEach((tr, i) => {
      tr.getBoundingClientRect = () => new DOMRect(0, i * 20, 100, 20)
    })
    const grip = container.querySelector("[data-grip=r0]")!
    await fireEvent.mouseDown(grip, { button: 0 })
    await fireEvent.mouseMove(window, { clientY: 55 })
    await new Promise(done => setTimeout(done, 40))
    expect(document.querySelector("[data-grid-drop-line]")).not.toBeNull()
    await fireEvent.mouseUp(window, { clientY: 55 })
    expect(grid.rows.map(row => row.id)).toEqual(["r1", "r2", "r0"])
    expect(document.querySelector("[data-grid-drop-line]")).toBeNull()
  })
})

it("marks the headers of the selection, and gives the bodies its rows", async () => {
  const { click, container } = mount("<DataGridCrossHighlight /><Active />", {
    components: { ...components, Active },
  })
  await click("r1:a")
  await click("r2:a", { shiftKey: true })
  await nextTick()
  const headers = () =>
    [...container.querySelectorAll("th[data-active-column=true]")].map(el =>
      el.getAttribute("data-col-id"),
    )
  expect(headers()).toEqual(["a"])
  expect(activeCell.value?.rowRange).toEqual({ min: 1, max: 2 })
  await fireEvent.mouseDown(document.body)
  await nextTick()
  expect(headers()).toEqual([])
})

describe("the status bar", () => {
  const statusOf = async (raws: string[], minCells = 1) => {
    const ids = raws.map((_, i) => `c${i}`)
    const { click, container } = mount(
      `<div data-status><DataGridStatusBar :min-cells="${minCells}" /></div>`,
      {
        ids,
        rows: [
          {
            id: "r0",
            ...Object.fromEntries(ids.map((id, i) => [id, valid(raws[i]!)])),
          },
        ],
      },
    )
    await click("r0:c0")
    await click(`r0:c${raws.length - 1}`, { shiftKey: true })
    return container
      .querySelector("[data-status]")!
      .textContent!.replace(/\s+/g, " ")
  }

  it.each([
    [
      ["0x1F", "1e3", "1,2,3", "2,000"],
      ["Count 4", "Sum 2,000", "Max 2,000"],
    ],
    [
      ["-1,234.5", "200", " 30.5 ", ".5", "5.", "-.5"],
      ["Count 6", "Sum -999", "Avg -166.5", "Min -1,234.5", "Max 200"],
    ],
  ])("reads plain numbers in %j", async (raws, expected) => {
    const text = await statusOf(raws)
    for (const part of expected) expect(text).toContain(part)
  })

  it("shows nothing for one cell", async () => {
    expect((await statusOf(["1"], 2)).trim()).toBe("")
  })
})

describe("the buttons", () => {
  it("undo and redo, when there is something to", async () => {
    const { grid } = mount("<DataGridUndo /><DataGridRedo />")
    const undo = screen.getByRole<HTMLButtonElement>("button", { name: "Undo" })
    const redo = screen.getByRole<HTMLButtonElement>("button", { name: "Redo" })
    expect([undo.disabled, redo.disabled]).toEqual([true, true])
    grid.setCell("r0", "a", valid("x"))
    await nextTick()
    await fireEvent.click(undo)
    expect(rawOf(grid.rows[0], "a")).toBe("a0")
    await fireEvent.click(redo)
    expect(rawOf(grid.rows[0], "a")).toBe("x")
  })

  it("add rows up to the limit, and go to the first new one", async () => {
    const { grid, active } = mount("<DataGridAddRows :count='2' />", {
      options: { maxRows: 5 },
    })
    const add = screen.getByRole<HTMLButtonElement>("button", {
      name: "Add 2 rows",
    })
    await fireEvent.click(add)
    expect(grid.rows).toHaveLength(5)
    expect(active()).toBe(`${grid.rows[3]!.id}:a`)
    expect(add.disabled).toBe(true)
  })

  it("clear all, which one can undo", async () => {
    const { grid } = mount("<DataGridClearAll />")
    await fireEvent.click(screen.getByRole("button", { name: "Clear all" }))
    expect(table(grid)).toEqual([" ", " ", " "])
    grid.undo()
    expect(rawOf(grid.rows[0], "a")).toBe("a0")
  })

  it("show the shortcuts", async () => {
    mount("<DataGridShortcutsButton />")
    await fireEvent.click(
      screen.getByRole("button", { name: "Keyboard shortcuts" }),
    )
    const dialog = await screen.findByRole("dialog", {
      name: "Keyboard shortcuts",
    })
    expect(within(dialog).getAllByText("Undo").length).toBeGreaterThan(0)
  })
})

describe("the row menu", () => {
  const open = async (pieces = clipboardPiece) => {
    const view = mount(pieces, {
      body: `<DataTableHeader /><DataTableBody>
        <DataTableRowContextMenuSlot><GridRowMenu /></DataTableRowContextMenuSlot>
      </DataTableBody>`,
    })
    await view.click("r0:a")
    await view.click("r1:a", { shiftKey: true })
    await fireEvent.contextMenu(view.cell("r1:a"))
    await screen.findByRole("menu")
    return view
  }
  const pick = async (name: string) => {
    await fireEvent.click(screen.getByRole("menuitem", { name }))
    await nextTick()
  }

  it("works on all selected rows", async () => {
    const { grid } = await open()
    await pick("Insert rows above")
    expect(grid.rows).toHaveLength(5)
    expect(grid.rows[2]!.id).toBe("r0")
  })

  it("deletes them", async () => {
    const { grid } = await open()
    await pick("Delete rows")
    expect(grid.rows.map(row => row.id)).toEqual(["r2"])
  })

  it("keeps the cells when the browser does not allow a cut", async () => {
    Object.assign(navigator, {
      clipboard: { writeText: () => Promise.reject(new Error("no")) },
    })
    const { grid } = await open()
    await pick("Cut")
    expect(rawOf(grid.rows[0], "a")).toBe("a0")
  })

  it("cuts what it copied, also when the selection changes meanwhile", async () => {
    let allow = () => {}
    const writeText = () => new Promise<void>(done => (allow = done))
    Object.assign(navigator, { clipboard: { writeText } })
    const { grid, click } = await open()
    await pick("Cut")
    await click("r2:a")
    allow()
    await vi.waitFor(() => expect(rawOf(grid.rows[0], "a")).toBe(""))
    expect(grid.rows.map(row => rawOf(row, "a"))).toEqual(["", "", "a2"])
  })

  it("has no Copy without DataGridClipboard", async () => {
    await open("")
    expect(screen.queryByRole("menuitem", { name: "Copy" })).toBeNull()
  })
})

it("resolves what it pastes with the column's own rule", async () => {
  const resolve = vi.fn(resolveCell)
  const { click } = mount(`<DataGridClipboard :resolve-cell="resolve" />`, {
    setup: () => ({ resolve }),
  })
  await click("r0:a")
  await clipboard("paste", "1\t2")
  expect(resolve.mock.calls).toEqual([
    ["a", "1"],
    ["b", "2"],
  ])
})
