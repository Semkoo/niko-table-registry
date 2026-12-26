import { fireEvent, render } from "@testing-library/svelte"
import { flushSync, tick } from "svelte"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useGridChanges } from "#lib/components/niko-table/grid/hooks/use-grid-changes.svelte.js"
import type { DataGridState } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
import type { GridRow } from "#lib/components/niko-table/grid/types/grid-cell.js"
import GridChecked from "../fixtures/GridChecked.svelte"
import GridOfPage from "../fixtures/GridOfPage.svelte"
import GridPerRecord from "../fixtures/GridPerRecord.svelte"
import GridWithPanel from "../fixtures/GridWithPanel.svelte"
import { box, rawBox } from "../state.svelte"
import {
  gridRows,
  mountGrid,
  probe,
  rawOf,
  resolveCell,
  type,
} from "./grid-helpers"

const outside = document.createElement("button")
beforeEach(() => document.body.append(outside))
afterEach(() => {
  outside.remove()
  vi.restoreAllMocks()
})

type PageGrid = DataGridState<GridRow>

const raws = (rows: GridRow[], id = "a") =>
  rows.map(row => `${row.id}=${rawOf(row, id) ?? ""}`)
const settled = async () => {
  await tick()
  await tick()
}

/** A grid with rows that the page holds in `$state` or `$state.raw`. */
function mountPage(
  rows: { value: GridRow[] },
  onRowsChange: (next: GridRow[]) => void = next => (rows.value = next),
) {
  const view = mountGrid({
    options: { initialRows: undefined, rows: () => rows.value, onRowsChange },
  })
  return {
    ...view,
    async typeIn(key: string, text: string) {
      await view.edit(key)
      await type(view.input(key)!, text)
    },
  }
}

const HOLDERS = [
  ["$state.raw", rawBox],
  ["$state", box],
] as const

/** Chromium takes the focus away, with a `blur`, while an input is removed. */
function blurOnRemoval() {
  const remove = Element.prototype.remove
  vi.spyOn(Element.prototype, "remove").mockImplementation(function (
    this: Element,
  ) {
    const active = document.activeElement
    if (active instanceof HTMLElement && this.contains(active))
      // Not `active.blur()`: a removal does not go through the method.
      HTMLElement.prototype.blur.call(active)
    remove.call(this)
  })
}

describe.each([
  ["Safari", () => {}],
  ["Chromium", blurOnRemoval],
])("an open editor, closed as in %s", (_, prepare) => {
  beforeEach(prepare)

  describe.each(HOLDERS)("with rows in %s", (_, hold) => {
    it("keeps the rows a refresh brings, and what was typed", async () => {
      const rows = hold<GridRow[]>(gridRows(3))
      const { grid, typeIn } = mountPage(rows)
      await typeIn("r1:a", "typed")
      rows.value = [
        ...rows.value.map(row => ({ ...row, b: resolveCell("b", "fresh") })),
        gridRows(4)[3]!,
      ]
      grid.selectCell({ rowId: "r2", columnId: "a" })
      await settled()
      expect(raws(rows.value)).toEqual(["r0=a0", "r1=typed", "r2=a2", "r3=a3"])
      expect(raws(rows.value, "b").slice(0, 3)).toEqual([
        "r0=fresh",
        "r1=fresh",
        "r2=fresh",
      ])
      expect(raws(grid.rows)).toEqual(raws(rows.value))
    })

    describe.each([
      ["focus()", () => outside.focus()],
      ["blur()", () => (document.activeElement as HTMLElement).blur()],
    ])("and a panel that closes calls %s", (_, onLeave) => {
      async function mountWithPanel(rows: GridRow[]) {
        const page = hold({ id: "A", rows })
        const panel = box(true)
        const { container } = render(GridWithPanel, { page, panel, onLeave })
        const cell = container.querySelector<HTMLElement>("[data-cell='r0:a']")!
        await fireEvent.dblClick(cell)
        await type(cell.querySelector("input")!, "typed")
        return { page, panel }
      }

      it("keeps the rows of the same update, and what was typed", async () => {
        const { page, panel } = await mountWithPanel(gridRows(2))
        const refreshed = page.value.rows.map(row => ({
          ...row,
          b: resolveCell("b", "fresh"),
        }))
        page.value = { id: "A", rows: [...refreshed, gridRows(3)[2]!] }
        panel.value = false
        await settled()
        const { rows } = page.value
        expect(raws(rows)).toEqual(["r0=typed", "r1=a1", "r2=a2"])
        expect(raws(rows, "b")).toEqual(["r0=fresh", "r1=fresh", "r2=b2"])
      })

      it("does not undo clearAll", async () => {
        const { page, panel } = await mountWithPanel(gridRows(2))
        probe.grid!.grid.clearAll()
        panel.value = false
        await settled()
        expect(page.value.rows.map(row => rawOf(row, "a") ?? "")).toEqual([
          "",
          "",
        ])
      })

      it("leaves another record alone", async () => {
        const { page, panel } = await mountWithPanel(gridRows(2))
        page.value = { id: "B", rows: [{ id: "r0" }] }
        panel.value = false
        await settled()
        expect(page.value).toMatchObject({ id: "B", rows: [{ id: "r0" }] })
        expect(raws(page.value.rows)).toEqual(["r0="])
      })
    })

    it("does not undo clearAll", async () => {
      const rows = hold<GridRow[]>(gridRows(3))
      const { grid, typeIn } = mountPage(rows)
      await typeIn("r1:a", "typed")
      grid.clearAll()
      await settled()
      expect(rows.value.map(row => rawOf(row, "a") ?? "")).toEqual(["", "", ""])
    })

    it("does not undo addRows", async () => {
      const rows = hold<GridRow[]>(gridRows(2))
      const { grid, typeIn } = mountPage(rows)
      await typeIn("r1:a", "typed")
      const [added] = grid.addRows(1)
      grid.selectCell({ rowId: added!.id, columnId: "a" })
      await settled()
      expect(raws(rows.value)).toEqual(["r0=a0", "r1=typed", `${added!.id}=`])
      expect(grid.focusedCell?.rowId).toBe(added!.id)
    })

    it.each([
      ["its view", GridOfPage],
      ["its grid", GridPerRecord],
    ])("leaves another record alone when %s is new", async (_, component) => {
      const page = hold({ id: "A", rows: [{ id: "r0" }, { id: "r1" }] })
      const { container } = render(component, { page })
      const at = (key: string) =>
        container.querySelector<HTMLElement>(`[data-cell="${key}"]`)!
      await fireEvent.dblClick(at("r0:a"))
      await type(at("r0:a").querySelector("input")!, "typed")
      page.value = { id: "B", rows: [{ id: "r0" }, { id: "r1" }] }
      await settled()
      expect(raws(page.value.rows)).toEqual(["r0=", "r1="])
      expect(container.textContent).not.toContain("typed")
    })

    it("leaves another record alone that starts from the same rows", async () => {
      const blank = [{ id: "r0" }]
      const page = hold({ id: "A", rows: blank })
      const { container } = render(GridPerRecord, { page })
      const cell = container.querySelector<HTMLElement>("[data-cell='r0:a']")!
      await fireEvent.dblClick(cell)
      await type(cell.querySelector("input")!, "typed")
      page.value = { id: "B", rows: blank }
      await settled()
      expect(raws(page.value.rows)).toEqual(["r0="])
    })

    it("saves what was typed when the grid goes", async () => {
      const rows = hold<GridRow[]>(gridRows(2))
      const { typeIn, unmount } = mountPage(rows)
      await typeIn("r1:a", "typed")
      unmount()
      await settled()
      expect(raws(rows.value)).toEqual(["r0=a0", "r1=typed"])
    })
  })
})

describe.each(HOLDERS)("rows in %s", (_, hold) => {
  it("shows what the page makes of an edit", async () => {
    const rows = hold<GridRow[]>(gridRows(2))
    const { grid, typeIn, press, text } = mountPage(
      rows,
      next =>
        (rows.value = next.map(row => ({
          ...row,
          b: resolveCell("b", `${rawOf(row, "a")}!`),
        }))),
    )
    await typeIn("r0:a", "x")
    await press("Enter")
    expect(text("r0:b")).toBe("x!")
    expect(raws(grid.rows, "b")).toEqual(["r0=x!", "r1=a1!"])
    await typeIn("r1:a", "y")
    await press("Enter")
    expect(raws(rows.value, "b")).toEqual(["r0=x!", "r1=y!"])
    grid.undo()
    expect(raws(grid.rows, "b")).toEqual(["r0=x!", "r1=a1!"])
  })

  it("takes an edit back that the page refuses, without an undo step", async () => {
    const rows = hold<GridRow[]>(gridRows(2))
    const { grid, typeIn, press, text } = mountPage(rows, () => {})
    await typeIn("r0:a", "x")
    await press("Enter")
    expect(text("r0:a")).toBe("a0")
    expect(grid.canUndo).toBe(false)
  })

  it.each([
    ["added row", (grid: PageGrid) => grid.addRows(1)],
    ["inserted row", (grid: PageGrid) => grid.insertRows("r0", "below", 1)],
    ["removed row", (grid: PageGrid) => grid.removeRow("r1")],
    ["cleared grid", (grid: PageGrid) => grid.clearAll()],
    ["undo", (grid: PageGrid) => grid.undo()],
  ])("leaves nothing of a refused %s", async (_, change) => {
    const rows = hold<GridRow[]>(gridRows(2))
    let isOpen = true
    const { grid, click } = mountPage(rows, next => {
      if (isOpen) rows.value = next
    })
    grid.setCell("r0", "a", resolveCell("a", "x"))
    await click("r1:a")
    isOpen = false
    const before = [...grid.rows]
    const { lastCommit, focusedCell } = grid
    expect(change(grid) ?? []).toEqual([])
    await settled()
    expect(grid.rows).toEqual(before)
    expect(grid.lastCommit).toBe(lastCommit)
    expect(grid.focusedCell).toEqual(focusedCell)
    expect(grid.selectionAnchor).toEqual(focusedCell)
    expect([grid.canUndo, grid.canRedo]).toEqual([true, false])
  })

  it.each([
    ["does nothing", 0, () => {}],
    [
      "sets a new list of its old rows",
      0,
      (rows: { value: GridRow[] }) => (rows.value = [...rows.value]),
    ],
    [
      "makes new rows without the check",
      0,
      (rows: { value: GridRow[] }) =>
        (rows.value = rows.value.map(row => ({ ...row }))),
    ],
    [
      "sets the rows later",
      1,
      (rows: { value: GridRow[] }, next: GridRow[]) =>
        void setTimeout(() => (rows.value = next), 5),
    ],
  ])(
    "lets an effect check the rows when the page %s",
    async (_, ends, onRowsChange) => {
      const rows = hold<GridRow[]>(gridRows(2))
      const onCheck = vi.fn<(grid: PageGrid) => void>()
      const { container } = render(GridChecked, {
        rows,
        onRowsChange: next => onRowsChange(rows, next),
        onCheck,
      })
      flushSync()
      await new Promise(done => setTimeout(done, 30))
      flushSync()
      expect(onCheck).toHaveBeenCalledTimes(1 + ends)
      expect(container.textContent).toBe(ends ? "checked,checked" : "b0,b1")
    },
  )

  it.each([
    ["blur()", (input: HTMLInputElement) => input.blur()],
    ["the focus on a button", () => outside.focus()],
  ])("has the text right after %s", async (_, leave) => {
    const rows = hold<GridRow[]>(gridRows(2))
    const { grid, typeIn, input } = mountPage(rows)
    await typeIn("r0:a", "typed")
    leave(input("r0:a")!)
    // Before anything the person does next, such as the click on a button.
    await Promise.resolve()
    expect(raws(rows.value)).toEqual(["r0=typed", "r1=a1"])
    expect(grid.editingCell).toBeNull()
  })

  it("keeps the selection when the page removes its first row", async () => {
    const rows = hold<GridRow[]>(gridRows(4))
    const { grid, click, press, container } = mountPage(rows)
    await click("r1:a")
    await click("r2:a", { shiftKey: true })
    rows.value = rows.value.filter(row => row.id !== "r1")
    await settled()
    const selected = () => container.querySelectorAll("[aria-selected]").length
    expect(selected()).toBe(1)
    await press("ArrowDown", { shiftKey: true })
    expect(selected()).toBe(2)
    await press("Delete")
    expect(raws(grid.rows)).toEqual(["r0=a0", "r2=", "r3="])
  })
})

describe("a deep $state list", () => {
  it("shows a pushed row, and keeps it through edits", async () => {
    const rows = box<GridRow[]>(gridRows(2))
    const { text, typeIn, press } = mountPage(rows)
    rows.value.push({ id: "p1", a: resolveCell("a", "one") })
    await tick()
    expect(text("p1:a")).toBe("one")
    await typeIn("r0:a", "x")
    await press("Enter")
    rows.value.push({ id: "p2", a: resolveCell("a", "two") })
    await tick()
    expect(text("p2:a")).toBe("two")
    await typeIn("r0:a", "y")
    await press("Enter")
    expect(raws(rows.value)).toEqual(["r0=y", "r1=a1", "p1=one", "p2=two"])
  })

  it("draws only the row that the page changes in place", async () => {
    const rows = box<GridRow[]>(gridRows(3))
    const { text, grid } = mountPage(rows)
    const [first, second] = grid.rows
    rows.value[1]!.a = resolveCell("a", "in place")
    await tick()
    expect(text("r1:a")).toBe("in place")
    expect(grid.rows[0]).toBe(first)
    expect(grid.rows[1]).not.toBe(second)
  })

  it("starts saved, and knows which rows changed", () => {
    const initialRows = gridRows(3)
    const rows = box<GridRow[]>(initialRows)
    const { grid } = mountPage(rows)
    const changes = useGridChanges(grid, { initialRows })
    const dirty = () => [...changes.dirtyRowIds]
    expect(dirty()).toEqual([])
    grid.setCell("r1", "a", resolveCell("a", "x"))
    expect(dirty()).toEqual(["r1"])
    changes.reconcile({ succeededIds: ["r1"], sent: changes.getChangeSet() })
    expect(dirty()).toEqual([])
    rows.value[2]!.a = resolveCell("a", "in place")
    rows.value.push({ id: "p1", a: resolveCell("a", "new") })
    flushSync()
    expect(dirty()).toEqual(["p1", "r2"].sort())
    changes.reset(rows.value)
    expect(dirty()).toEqual([])
  })
})
