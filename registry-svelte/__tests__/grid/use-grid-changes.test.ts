import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { saveOnEdit, watched } from "../state.svelte"
import { rawOf, valid } from "./values"
import { useDataGrid } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
import {
  useGridChanges,
  type UseGridChangesOptions,
} from "#lib/components/niko-table/grid/hooks/use-grid-changes.svelte.js"
import type { GridRow } from "#lib/components/niko-table/grid/types/grid-cell.js"

const row = (id: string, a: string): GridRow => ({ id, a: valid(a) })
const isEqual = (x: GridRow, y: GridRow) => rawOf(x, "a") === rawOf(y, "a")

function setup(
  initialRows: GridRow[] = [],
  options: UseGridChangesOptions<GridRow> = {},
) {
  let n = 0
  const grid = useDataGrid<GridRow>({
    columnIds: ["a"],
    createEmptyRow: id => ({ id }),
    initialRows,
    makeId: () => `n${n++}`,
  })
  const changes = useGridChanges(grid, { initialRows, ...options })
  const ids = () => {
    const { created, updated, deleted } = changes.getChangeSet()
    return {
      created: created.map(r => r.id),
      updated: updated.map(r => r.id),
      deleted,
    }
  }
  return { grid, changes, ids }
}

describe("what has to be saved", () => {
  it("is all people add to a new grid", () => {
    const { grid, changes, ids } = setup()
    expect(changes.isDirty).toBe(false)
    const [first, second] = grid.addRows(2)
    grid.setCell(first!.id, "a", valid("hi"))
    grid.setCell(second!.id, "a", valid("ho"))
    expect(ids()).toEqual({ created: ["n0", "n1"], updated: [], deleted: [] })
    grid.removeRow(first!.id)
    expect(ids().created).toEqual([second!.id])
    expect(changes.dirtyRowIds.has(first!.id)).toBe(false)
  })

  it("is not the blank rows nobody typed in", () => {
    const grid = useDataGrid<GridRow>({
      columnIds: ["a"],
      createEmptyRow: id => ({ id }),
    })
    const changes = useGridChanges(grid)
    expect(changes.isDirty).toBe(false)
    grid.updateRows(rows => [{ ...rows[0]!, a: valid("x") }, ...rows.slice(1)])
    expect([...changes.dirtyRowIds]).toEqual(["row-0"])
  })

  it("is not a blank row someone added, or emptied before it was saved", () => {
    const { grid, changes, ids } = setup([row("e1", "one")])
    const [added] = grid.addRows(2)
    expect(changes.isDirty).toBe(false)
    grid.setCell(added!.id, "a", valid("x"))
    expect(ids().created).toEqual([added!.id])
    grid.setCell(added!.id, "a", { raw: "", value: null, status: "empty" })
    expect(changes.isDirty).toBe(false)
  })

  it("is a saved row someone emptied", () => {
    const { grid, ids } = setup([row("e1", "one")])
    grid.setCell("e1", "a", { raw: "", value: null, status: "empty" })
    expect(ids().updated).toEqual(["e1"])
  })

  it("tells new, changed and removed rows apart", () => {
    const { grid, ids } = setup([row("e1", "one"), row("e2", "two")])
    grid.setCell("e1", "a", valid("edited"))
    grid.setCell(grid.addRows(1)[0]!.id, "a", valid("new"))
    grid.removeRow("e2")
    expect(ids()).toEqual({ created: ["n0"], updated: ["e1"], deleted: ["e2"] })
  })

  it("follows undo and redo", () => {
    const { grid, changes } = setup([row("e1", "x")])
    grid.setCell("e1", "a", valid("y"))
    expect(changes.isDirty).toBe(true)
    grid.undo()
    expect(changes.isDirty).toBe(false)
    grid.redo()
    expect(changes.isDirty).toBe(true)
  })

  it("is not a value typed back, with isEqual", () => {
    const { grid, changes, ids } = setup([row("e1", "x")], { isEqual })
    grid.setCell("e1", "a", valid("y"))
    expect(ids().updated).toEqual(["e1"])
    grid.setCell("e1", "a", valid("x"))
    expect(changes.isDirty).toBe(false)
  })
})

describe("after a save", () => {
  it("keeps the rows that failed, and says which", () => {
    const { grid, changes, ids } = setup()
    for (const { id } of grid.addRows(2)) grid.setCell(id, "a", valid("x"))
    changes.reconcile({ succeededIds: ["n0"], failedIds: ["n1"] })
    expect(ids().created).toEqual(["n1"])
    expect([...changes.failedRowIds]).toEqual(["n1"])
    grid.setCell("n0", "a", valid("later"))
    expect(ids().updated).toEqual(["n0"])
  })

  it("keeps an edit made while it ran", () => {
    const { grid, changes } = setup([row("r1", "x")], { isEqual })
    grid.setCell("r1", "a", valid("saved"))
    const sent = changes.getChangeSet()
    grid.setCell("r1", "a", valid("typed since"))
    changes.reconcile({ succeededIds: ["r1"], sent })
    expect(rawOf(changes.getChangeSet().updated[0], "a")).toBe("typed since")
  })

  it("is clean without one", () => {
    const { grid, changes } = setup([row("r1", "x")])
    grid.setCell("r1", "a", valid("saved"))
    changes.reconcile({ succeededIds: ["r1"], sent: changes.getChangeSet() })
    expect(changes.isDirty).toBe(false)
  })

  it("creates a row again whose delete was undone after it was saved", () => {
    const { grid, changes, ids } = setup([row("r1", "x"), row("r2", "y")])
    grid.removeRow("r1")
    changes.reconcile({ succeededIds: ["r1"], sent: changes.getChangeSet() })
    expect(changes.isDirty).toBe(false)
    grid.undo()
    expect(ids()).toEqual({ created: ["r1"], updated: [], deleted: [] })
  })

  it.each(["r1", "n0"])("still deletes %s, removed while it ran", id => {
    const { grid, changes, ids } = setup([row("r1", "x"), row("r2", "y")])
    grid.setCell("r1", "a", valid("saved"))
    grid.addRows(1)
    grid.setCell("n0", "a", valid("new"))
    const sent = changes.getChangeSet()
    grid.removeRow(id)
    changes.reconcile({ succeededIds: ["r1", "n0"], sent })
    expect(ids()).toEqual({ created: [], updated: [], deleted: [id] })
    changes.reconcile({ succeededIds: [id], sent: changes.getChangeSet() })
    expect(changes.isDirty).toBe(false)
  })

  it("creates a row again whose delete was undone while it ran", () => {
    const { grid, changes, ids } = setup([row("r1", "x"), row("r2", "y")])
    grid.removeRow("r1")
    const sent = changes.getChangeSet()
    grid.undo()
    changes.reconcile({ succeededIds: ["r1"], sent })
    expect(ids()).toEqual({ created: ["r1"], updated: [], deleted: [] })
  })

  it("wakes an effect for a row typed in meanwhile, not for a failure", () => {
    const { grid, changes } = setup([row("r1", "x")])
    const saves = watched(() => [...changes.dirtyRowIds].join())
    grid.setCell("r1", "a", valid("y"))
    expect(saves()).toEqual(["", "r1"])
    const sent = changes.getChangeSet()
    grid.setCell("r1", "a", valid("z"))
    expect(saves()).toHaveLength(3)
    changes.reconcile({ succeededIds: ["r1"], sent })
    expect(saves()).toEqual(["", "r1", "r1", "r1"])
    changes.reconcile({ failedIds: ["r1"] })
    expect(saves()).toHaveLength(4)
  })
})

it("starts over with reset", () => {
  const { grid, changes } = setup()
  grid.addRows(1)
  changes.reset()
  expect(changes.isDirty).toBe(false)
})

describe("saving on each edit, as the docs do", () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  /** A server that takes two seconds, and saves what `accepts` lets through. */
  function open(accepts: (id: string) => boolean) {
    const view = setup([row("r1", "x"), row("r2", "x")])
    const { changes, ids } = view
    const sent: ReturnType<typeof ids>[] = []
    const stop = saveOnEdit(changes, async () => {
      const set = changes.getChangeSet()
      sent.push(ids())
      await new Promise(done => setTimeout(done, 2000))
      const all = [...set.created, ...set.updated].map(r => r.id)
      changes.reconcile({
        succeededIds: all.filter(accepts),
        failedIds: all.filter(id => !accepts(id)),
        sent: set,
      })
    })
    return { ...view, sent, stop }
  }

  it("creates a row once when someone edits another during the save", async () => {
    const { grid, changes, sent, stop } = open(() => true)
    const [added] = grid.addRows(1)
    grid.setCell(added!.id, "a", valid("new"))
    await vi.advanceTimersByTimeAsync(1000)
    grid.setCell("r1", "a", valid("y"))
    await vi.advanceTimersByTimeAsync(20_000)
    expect(sent).toEqual([
      { created: [added!.id], updated: [], deleted: [] },
      { created: [], updated: ["r1"], deleted: [] },
    ])
    expect(changes.isDirty).toBe(false)
    stop()
  })

  it("does not try a refused row again for ever", async () => {
    const { grid, sent, stop } = open(id => id !== "r2")
    grid.setCell("r1", "a", valid("y"))
    grid.setCell("r2", "a", valid("y"))
    await vi.advanceTimersByTimeAsync(60_000)
    expect(sent.map(({ updated }) => updated)).toEqual([["r1", "r2"], ["r2"]])
    stop()
  })
})
