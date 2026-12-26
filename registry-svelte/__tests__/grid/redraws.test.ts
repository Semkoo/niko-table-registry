/** A move of the active cell must cost the same in a table of any size. */
import { tick } from "svelte"
import { fireEvent } from "@testing-library/svelte"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import GridCountedCell from "../fixtures/GridCountedCell.svelte"
import { fakeLayout } from "../helpers"
import {
  gridRows,
  mountGrid,
  piece,
  resolveCell,
  type,
  type MountGridOptions,
} from "./grid-helpers"
import DataGridClipboard from "#lib/components/niko-table/grid/components/data-grid-clipboard.svelte"
import DataGridCrossHighlight from "#lib/components/niko-table/grid/components/data-grid-cross-highlight.svelte"
import DataGridFillHandle from "#lib/components/niko-table/grid/components/data-grid-fill-handle.svelte"
import DataGridMove from "#lib/components/niko-table/grid/components/data-grid-move.svelte"

/** The cells whose own content read something new. */
let contents: string[] = []
/** The cells whose elements changed, with the borders and the handle on them. */
let changed: MutationObserver
let records: MutationRecord[] = []
beforeEach(() => {
  changed = new MutationObserver(found => void records.push(...found))
})
afterEach(() => {
  changed.disconnect()
  vi.restoreAllMocks()
})

function drawnAgain() {
  const shells = new Set<string>()
  for (const { target } of [...records, ...changed.takeRecords()]) {
    const element = target instanceof Element ? target : target.parentElement
    const cell =
      element?.closest<HTMLElement>("[data-cell]") ??
      element?.closest("td")?.querySelector<HTMLElement>("[data-cell]")
    if (cell) shells.add(cell.dataset.cell!)
  }
  const result = { contents: contents.sort(), shells: [...shells].sort() }
  contents = []
  records = []
  return result
}

async function mountCounted(options: MountGridOptions = {}) {
  const view = mountGrid({
    rows: gridRows(40),
    cell: piece(GridCountedCell, {
      resolveCell,
      onRead: (key: string) => contents.push(key),
    }),
    pieces: [
      piece(DataGridClipboard, { resolveCell }),
      piece(DataGridFillHandle),
      piece(DataGridMove),
      piece(DataGridCrossHighlight),
    ],
    ...options,
  })
  await tick()
  changed.observe(view.container, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
  })
  return view
}

const bodies: [string, MountGridOptions][] = [
  ["40 rows", {}],
  ["10,000 rows, virtual", { rows: gridRows(10_000), isVirtual: true }],
]

describe.each(bodies)("what draws again in %s", (_, options) => {
  beforeEach(() => {
    if (options.isVirtual) fakeLayout()
  })

  it("is two cells when the active cell moves", async () => {
    const { click, press } = await mountCounted(options)
    await click("r3:a")
    drawnAgain()
    await click("r6:b")
    const moved = ["r3:a", "r6:b"]
    expect(drawnAgain()).toEqual({ contents: moved, shells: moved })
    await press("ArrowDown")
    const next = ["r6:b", "r7:b"]
    expect(drawnAgain()).toEqual({ contents: next, shells: next })
  })

  it("is one cell while one types, and one when it is saved", async () => {
    const { click, press, input, grid } = await mountCounted(options)
    await click("r3:a")
    drawnAgain()
    await press("x")
    expect(drawnAgain()).toEqual({ contents: ["r3:a"], shells: ["r3:a"] })
    await type(input("r3:a")!, "xy")
    await type(input("r3:a")!, "xyz")
    expect(drawnAgain()).toEqual({ contents: [], shells: [] })
    await fireEvent.keyDown(input("r3:a")!, { key: "Escape" })
    drawnAgain()
    grid.setCell("r5", "a", { raw: "new", value: "new", status: "valid" })
    await tick()
    expect(drawnAgain()).toEqual({ contents: ["r5:a"], shells: ["r5:a"] })
  })

  it("is only what a growing selection takes in", async () => {
    const { click, press } = await mountCounted(options)
    await click("r0:a")
    await click("r5:b", { shiftKey: true })
    drawnAgain()
    await press("ArrowDown", { shiftKey: true })
    const { contents, shells } = drawnAgain()
    // The new row, and the cell that was active.
    expect(contents).toEqual(["r5:b", "r6:a", "r6:b"])
    // And the one that had the border under it.
    expect(shells).toEqual(["r5:a", "r5:b", "r6:a", "r6:b"])
  })

  it("is only what a drag takes in", async () => {
    const { cell, click } = await mountCounted(options)
    await click("r1:a")
    drawnAgain()
    document.elementFromPoint = () => cell("r2:a")
    await fireEvent.mouseDown(cell("r1:a"), { button: 0 })
    await fireEvent.mouseMove(window)
    await fireEvent.mouseUp(window)
    const both = ["r1:a", "r2:a"]
    expect(drawnAgain()).toEqual({ contents: both, shells: both })
  })
})
