import { fireEvent, render } from "@testing-library/svelte"
import { flushSync, tick } from "svelte"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useGridChanges } from "#lib/components/niko-table/grid/lib/use-grid-changes.svelte.js"
import type { GridRow } from "#lib/components/niko-table/grid/types/grid-cell.js"
import GridOfPage from "../fixtures/GridOfPage.svelte"
import GridPerRecord from "../fixtures/GridPerRecord.svelte"
import { box, rawBox } from "../state.svelte"
import { gridRows, mountGrid, rawOf, resolveCell, type } from "./grid-helpers"

afterEach(() => void vi.restoreAllMocks())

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
    if (active instanceof HTMLElement && this.contains(active)) active.blur()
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
