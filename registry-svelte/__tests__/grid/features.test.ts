import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/svelte"
import { tick } from "svelte"
import { afterEach, describe, expect, it, vi } from "vitest"
import GridGrip from "../fixtures/GridGrip.svelte"
import { textOf } from "../helpers"
import {
  gridRows,
  mountGrid,
  piece,
  probe,
  rawOf,
  resolveCell,
  valid,
  type MountGridOptions,
} from "./grid-helpers"
import DataGridAddRows from "#lib/components/niko-table/grid/components/data-grid-add-rows.svelte"
import DataGridClearAll from "#lib/components/niko-table/grid/components/data-grid-clear-all.svelte"
import DataGridClipboard from "#lib/components/niko-table/grid/components/data-grid-clipboard.svelte"
import DataGridCrossHighlight from "#lib/components/niko-table/grid/components/data-grid-cross-highlight.svelte"
import DataGridFillHandle from "#lib/components/niko-table/grid/components/data-grid-fill-handle.svelte"
import DataGridMove from "#lib/components/niko-table/grid/components/data-grid-move.svelte"
import DataGridRedo from "#lib/components/niko-table/grid/components/data-grid-redo.svelte"
import DataGridRowReorder from "#lib/components/niko-table/grid/components/data-grid-row-reorder.svelte"
import DataGridShortcutsButton from "#lib/components/niko-table/grid/components/data-grid-shortcuts-button.svelte"
import DataGridStatusBar from "#lib/components/niko-table/grid/components/data-grid-status-bar.svelte"
import DataGridUndo from "#lib/components/niko-table/grid/components/data-grid-undo.svelte"
import GridShortcutsList from "#lib/components/niko-table/grid/components/grid-shortcuts-list.svelte"

const mount = (
  pieces: NonNullable<MountGridOptions["pieces"]> = [],
  options: MountGridOptions = {},
) => mountGrid({ pieces, ...options })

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
  await tick()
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

const clipboardPiece = piece(DataGridClipboard, { resolveCell })

afterEach(() => void vi.restoreAllMocks())

describe("copy and paste", () => {
  it("copies the selection as a spreadsheet does, with an outline", async () => {
    const { click, press, container } = mount([clipboardPiece])
    await click("r0:a")
    await click("r1:b", { shiftKey: true })
    expect(await clipboard("copy")).toBe("a0\tb0\na1\tb1\n")
    expect(outlines(container, "copy")).toHaveLength(4)
    await press("Escape")
    expect(outlines(container, "copy")).toHaveLength(0)
  })

  it("cuts in one undo step", async () => {
    const { click, grid } = mount([clipboardPiece])
    await click("r0:a")
    expect(await clipboard("cut")).toBe("a0\n")
    expect(rawOf(grid.rows[0], "a")).toBe("")
    grid.undo()
    expect(rawOf(grid.rows[0], "a")).toBe("a0")
  })

  it("pastes a block, and adds the rows it needs", async () => {
    const { click, grid } = mount([clipboardPiece])
    await click("r2:a")
    await clipboard("paste", "1\t2\r\n3\t4\r\n")
    expect(table(grid)).toEqual(["a0 b0", "a1 b1", "1 2", "3 4"])
  })

  it("leaves out what does not fit to the right", async () => {
    const { click, grid } = mount([clipboardPiece])
    await click("r0:b")
    await clipboard("paste", "1\t2")
    expect(table(grid)[0]).toBe("a0 1")
  })

  it("repeats the copied cells over a bigger selection", async () => {
    const { click, grid } = mount([clipboardPiece], { rows: gridRows(4) })
    await click("r0:a")
    await click("r3:a", { shiftKey: true })
    await clipboard("paste", "x\ny")
    expect(grid.rows.map(row => rawOf(row, "a"))).toEqual(["x", "y", "x", "y"])
  })

  it("leaves a search box inside the grid its own clipboard", async () => {
    const { click, grid, root } = mount([clipboardPiece])
    const search = document.createElement("input")
    root().prepend(search)
    await click("r0:a")
    search.focus()
    await clipboard("paste", "hello")
    await clipboard("cut")
    expect(rawOf(grid.rows[0], "a")).toBe("a0")
  })

  it("leaves other fields, and an open editor, their own clipboard", async () => {
    const { click, press, input, grid } = mount([clipboardPiece])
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
    const { click, grid } = mount([piece(DataGridClipboard)])
    await click("r0:a")
    await clipboard("paste", "1")
    expect(rawOf(grid.rows[0], "a")).toBe("a0")
    expect(await clipboard("copy")).toBe("a0\n")
  })
})

describe("the fill handle", () => {
  const handle = () => document.querySelector("[data-grid-fill-handle]")!

  it("repeats the selected cells down", async () => {
    const { click, cell, grid } = mount([piece(DataGridFillHandle)], {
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
    const { click, cell, grid } = mount([piece(DataGridFillHandle)])
    await click("r2:a")
    await drag(handle(), cell("r0:a"))
    expect(grid.rows.map(row => rawOf(row, "a"))).toEqual(["a2", "a2", "a2"])
    await click("r0:a")
    await drag(handle(), cell("r0:b"))
    expect(rawOf(grid.rows[0], "b")).toBe("a2")
  })

  it("fills down to the last row with a double click", async () => {
    const { click, grid } = mount([piece(DataGridFillHandle)])
    await click("r0:a")
    await fireEvent.dblClick(handle())
    expect(grid.rows.map(row => rawOf(row, "a"))).toEqual(["a0", "a0", "a0"])
    expect(grid.editingCell).toBe(null)
  })
})

describe("moving cells by their border", () => {
  const grip = (el: HTMLElement) => el.querySelector("[data-grid-grip]")!

  it("moves them, and empties where they were", async () => {
    const { click, cell, grid } = mount([piece(DataGridMove)])
    await click("r0:a")
    await drag(grip(cell("r0:a")), cell("r1:b"))
    expect(table(grid)).toEqual([" b0", "a1 a0", "a2 b2"])
    grid.undo()
    expect(table(grid)).toEqual(["a0 b0", "a1 b1", "a2 b2"])
  })

  it("copies them with Ctrl, and moves onto themselves", async () => {
    const { click, cell, grid } = mount([piece(DataGridMove)])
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
    const { container, grid } = mount([piece(DataGridRowReorder)], {
      cell: piece(GridGrip),
    })
    ;[...container.querySelectorAll("tr[data-row-id]")].forEach((tr, i) => {
      tr.getBoundingClientRect = () => new DOMRect(-30, i * 20, 500, 20)
    })
    probe.table.scrollContainer!.getBoundingClientRect = () =>
      new DOMRect(10, 0, 100, 60)
    const grip = container.querySelector<HTMLElement>("[data-grip=r0]")!
    await fireEvent.mouseDown(grip, { button: 0 })
    await fireEvent.mouseMove(window, { clientY: 55 })
    await new Promise(done => setTimeout(done, 40))
    const line = document.querySelector<HTMLElement>("[data-grid-drop-line]")
    // No wider than the box a wide table scrolls in.
    expect([line?.style.left, line?.style.width]).toEqual(["10px", "100px"])
    expect(line?.parentElement).toBe(document.body)
    expect(grip.dataset.dragging).toBe("true")
    await fireEvent.mouseUp(window, { clientY: 55 })
    expect(grid.rows.map(row => row.id)).toEqual(["r1", "r2", "r0"])
    expect(document.querySelector("[data-grid-drop-line]")).toBeNull()
    expect(grip.dataset.dragging).toBeUndefined()
  })
})

it("marks the headers of the selection, and gives the bodies its rows", async () => {
  const { click, container } = mount([piece(DataGridCrossHighlight)])
  await click("r1:a")
  await click("r2:a", { shiftKey: true })
  await tick()
  const headers = () =>
    [...container.querySelectorAll("th[data-active-column=true]")].map(el =>
      el.getAttribute("data-col-id"),
    )
  expect(headers()).toEqual(["a"])
  expect(probe.table.activeCell?.rowRange).toEqual({ min: 1, max: 2 })
  await fireEvent.mouseDown(document.body)
  await tick()
  expect(headers()).toEqual([])
})

describe("the status bar", () => {
  const statusOf = async (raws: string[], minCells = 1) => {
    const ids = raws.map((_, i) => `c${i}`)
    const { click, container } = mount([], {
      ids,
      rows: [
        {
          id: "r0",
          ...Object.fromEntries(ids.map((id, i) => [id, valid(raws[i]!)])),
        },
      ],
      after: [piece(DataGridStatusBar, { minCells, class: "status" })],
    })
    await click("r0:c0")
    await click(`r0:c${raws.length - 1}`, { shiftKey: true })
    const bar = container.querySelector(".status")
    return bar && textOf(bar)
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
    expect(await statusOf(["1"], 2)).toBeNull()
  })
})

describe("the buttons", () => {
  it("undo and redo, when there is something to", async () => {
    const { grid } = mount([piece(DataGridUndo), piece(DataGridRedo)])
    const undo = screen.getByRole<HTMLButtonElement>("button", { name: "Undo" })
    const redo = screen.getByRole<HTMLButtonElement>("button", { name: "Redo" })
    expect([undo.disabled, redo.disabled]).toEqual([true, true])
    grid.setCell("r0", "a", valid("x"))
    await tick()
    await fireEvent.click(undo)
    expect(rawOf(grid.rows[0], "a")).toBe("a0")
    await fireEvent.click(redo)
    expect(rawOf(grid.rows[0], "a")).toBe("x")
  })

  it("add rows up to the limit, and go to the first new one", async () => {
    const { grid, active } = mount([piece(DataGridAddRows, { count: 2 })], {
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
    const { grid } = mount([piece(DataGridClearAll)])
    await fireEvent.click(screen.getByRole("button", { name: "Clear all" }))
    expect(table(grid)).toEqual([" ", " ", " "])
    grid.undo()
    expect(rawOf(grid.rows[0], "a")).toBe("a0")
  })

  it("list a shortcut that takes the same key twice", () => {
    const shortcut = { keys: ["G", "G"], description: "Go to the top" }
    render(GridShortcutsList, {
      groups: [{ category: "Mine", shortcuts: [shortcut] }],
    })
    expect(screen.getAllByText("G")).toHaveLength(2)
  })

  it("show the shortcuts", async () => {
    mount([piece(DataGridShortcutsButton)])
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
  const open = async (pieces = [clipboardPiece]) => {
    const view = mount(pieces, { hasRowMenu: true })
    await view.click("r0:a")
    await view.click("r1:a", { shiftKey: true })
    await fireEvent.contextMenu(view.cell("r1:a"))
    await screen.findByRole("menu")
    return view
  }
  const pick = async (name: string) => {
    await fireEvent.click(screen.getByRole("menuitem", { name }))
    await tick()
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
    await open([])
    expect(screen.queryByRole("menuitem", { name: "Copy" })).toBeNull()
  })
})

it("resolves what it pastes with the column's own rule", async () => {
  const resolve = vi.fn(resolveCell)
  const { click } = mount([piece(DataGridClipboard, { resolveCell: resolve })])
  await click("r0:a")
  await clipboard("paste", "1\t2")
  expect(resolve.mock.calls).toEqual([
    ["a", "1"],
    ["b", "2"],
  ])
})

describe("a piece that comes and goes", () => {
  it("works when it is there later, and again", async () => {
    const view = mount()
    const { click, rerender } = view
    const props = { grid: view.grid, ids: ["a", "b"] }
    await click("r0:a")
    const handles = () =>
      document.querySelectorAll("[data-grid-fill-handle]").length
    expect(handles()).toBe(0)
    for (let i = 0; i < 2; i++) {
      await rerender({ ...props, pieces: [piece(DataGridFillHandle)] })
      expect(handles()).toBe(1)
      await rerender({ ...props, pieces: [] })
      expect(handles()).toBe(0)
    }
  })

  it("takes its marks and its listeners along", async () => {
    const view = mount([clipboardPiece, piece(DataGridCrossHighlight)])
    await view.click("r0:a")
    await clipboard("copy")
    expect(outlines(view.container, "copy")).toHaveLength(1)
    expect(probe.table.activeCell).not.toBeNull()
    await view.rerender({ pieces: [] })
    expect(outlines(view.container, "copy")).toHaveLength(0)
    expect(probe.table.activeCell).toBeNull()
    await clipboard("paste", "1")
    expect(rawOf(view.grid.rows[0], "a")).toBe("a0")
  })
})

it("gives the focus back to the cell when the row menu closes", async () => {
  const { click, cell } = mount([clipboardPiece], { hasRowMenu: true })
  await click("r1:a")
  await fireEvent.contextMenu(cell("r1:a"))
  await screen.findByRole("menu")
  await fireEvent.click(
    screen.getByRole("menuitem", { name: "Clear contents" }),
  )
  await waitFor(() =>
    expect(cell("r1:a").contains(document.activeElement)).toBe(true),
  )
})
