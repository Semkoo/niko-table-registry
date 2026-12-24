import * as React from "react"
import { act, render, renderHook } from "@testing-library/react"
import { expect, test } from "vitest"

import type {
  CellState,
  GridRow,
} from "@/components/niko-table/grid/types/grid-cell"
import { useDataGrid } from "@/components/niko-table/grid/hooks/use-data-grid"
import {
  useGridChanges,
  type GridChanges,
  type UseGridChangesOptions,
} from "@/components/niko-table/grid/hooks/use-grid-changes"

const cell = (raw: string): CellState<string> => ({
  raw,
  value: raw || null,
  status: raw ? "valid" : "empty",
})
const createEmptyRow = (id: string): GridRow => ({ id })
const row = (id: string, a: string): GridRow => ({ id, a: cell(a) })

function setup(
  initialRows?: GridRow[],
  changeOpts?: Partial<UseGridChangesOptions<GridRow>>,
) {
  let n = 0
  const makeId = () => `n${n++}`
  return renderHook(() => {
    const grid = useDataGrid<GridRow>({
      columnIds: ["a", "b"],
      createEmptyRow,
      initialRows,
      initialRowCount: 0,
      makeId,
    })
    const changes = useGridChanges(grid, { initialRows, ...changeOpts })
    return { grid, changes }
  })
}

test("fresh import: untouched rows aren't dirty; adds + edits are creates", () => {
  const { result } = setup([])
  expect(result.current.changes.isDirty).toBe(false)

  let created: GridRow[] = []
  act(() => {
    created = result.current.grid.addRows(2)
  })
  expect(result.current.changes.isDirty).toBe(true)
  expect(result.current.changes.getChangeSet().created).toHaveLength(2)

  act(() => {
    result.current.grid.setCell(created[0]!.id, "a", cell("hi"))
  })
  const cs = result.current.changes.getChangeSet()
  expect(cs.created).toHaveLength(2)
  expect(cs.updated).toHaveLength(0)
  expect(cs.deleted).toHaveLength(0)
})

test("existing baseline: update / create / delete classify correctly", () => {
  const initial = [row("e1", "one"), row("e2", "two")]
  const { result } = setup(initial)
  expect(result.current.changes.isDirty).toBe(false)

  act(() => result.current.grid.setCell("e1", "a", cell("edited")))
  act(() => {
    result.current.grid.addRows(1)
  })
  act(() => result.current.grid.removeRow("e2"))

  const cs = result.current.changes.getChangeSet()
  expect(cs.updated.map(r => r.id)).toEqual(["e1"])
  expect(cs.created).toHaveLength(1)
  expect(cs.deleted).toEqual(["e2"])
})

test("a new row that is then removed is not persisted", () => {
  const { result } = setup([])
  let created: GridRow[] = []
  act(() => {
    created = result.current.grid.addRows(2)
  })
  act(() => result.current.grid.removeRow(created[0]!.id))
  const cs = result.current.changes.getChangeSet()
  expect(cs.created.map(r => r.id)).toEqual([created[1]!.id])
  expect(result.current.changes.dirtyRowIds.has(created[0]!.id)).toBe(false)
})

test("getChangeSet filters a revert-to-original (value isEqual)", () => {
  const initial = [row("e1", "orig")]
  const isEqual = (a: GridRow, b: GridRow) =>
    (a.a as CellState<string>)?.raw === (b.a as CellState<string>)?.raw
  const { result } = setup(initial, { isEqual })

  act(() => result.current.grid.setCell("e1", "a", cell("changed")))
  expect(result.current.changes.getChangeSet().updated).toHaveLength(1)

  act(() => result.current.grid.setCell("e1", "a", cell("orig")))
  // dirtyRowIds is conservative (still flags e1) but getChangeSet is precise:
  expect(result.current.changes.getChangeSet().updated).toHaveLength(0)
})

test("reconcile clears succeeded, keeps failed + populates failedRowIds", () => {
  const { result } = setup([])
  let created: GridRow[] = []
  act(() => {
    created = result.current.grid.addRows(2)
  })
  const [n1, n2] = [created[0]!.id, created[1]!.id]

  act(() =>
    result.current.changes.reconcile({ succeededIds: [n1], failedIds: [n2] }),
  )
  expect(result.current.changes.dirtyRowIds.has(n1)).toBe(false)
  expect(result.current.changes.dirtyRowIds.has(n2)).toBe(true)
  expect([...result.current.changes.failedRowIds]).toEqual([n2])
  expect(result.current.changes.getChangeSet().created.map(r => r.id)).toEqual([
    n2,
  ])
})

test("reconcile folds a succeeded create into the baseline (clean)", () => {
  const { result } = setup([])
  act(() => {
    result.current.grid.addRows(1)
  })
  const id = result.current.grid.rows[0]!.id
  act(() => result.current.changes.reconcile({ succeededIds: [id] }))
  expect(result.current.changes.isDirty).toBe(false)
  expect(result.current.changes.getChangeSet().created).toHaveLength(0)
})

test("reset re-baselines the current rows as clean", () => {
  const { result } = setup([])
  act(() => {
    result.current.grid.addRows(1)
  })
  expect(result.current.changes.isDirty).toBe(true)
  act(() => result.current.changes.reset())
  expect(result.current.changes.isDirty).toBe(false)
})

test("undo / redo re-classify via the bulk recompute", () => {
  const { result } = setup([])
  act(() => {
    result.current.grid.addRows(1)
  })
  expect(result.current.changes.isDirty).toBe(true)
  act(() => result.current.grid.undo())
  expect(result.current.changes.isDirty).toBe(false)
  act(() => result.current.grid.redo())
  expect(result.current.changes.isDirty).toBe(true)
})

const sameA = (x: GridRow, y: GridRow) =>
  (x.a as CellState<string> | undefined)?.raw ===
  (y.a as CellState<string> | undefined)?.raw

test("an edit typed while a save is in flight stays dirty after reconcile", () => {
  const { result } = setup([row("r1", "x")], { isEqual: sameA })
  act(() => {
    result.current.grid.setCell("r1", "a", cell("saved"))
  })
  const sent = result.current.changes.getChangeSet()
  expect(sent.updated).toHaveLength(1)

  // The user keeps typing before the server answers, and a preview reads the
  // change set again on render: neither may change what counts as sent.
  act(() => {
    result.current.grid.setCell("r1", "a", cell("typed-during-save"))
  })
  result.current.changes.getChangeSet()
  act(() => {
    result.current.changes.reconcile({ succeededIds: ["r1"], sent })
  })

  expect([...result.current.changes.dirtyRowIds]).toEqual(["r1"])
  const next = result.current.changes.getChangeSet().updated
  expect((next[0]!.a as CellState<string>).raw).toBe("typed-during-save")
})

test("a save with no later edit reads clean after reconcile", () => {
  const { result } = setup([row("r1", "x")], { isEqual: sameA })
  act(() => {
    result.current.grid.setCell("r1", "a", cell("saved"))
  })
  const sent = result.current.changes.getChangeSet()
  act(() => {
    result.current.changes.reconcile({ succeededIds: ["r1"], sent })
  })
  expect(result.current.changes.isDirty).toBe(false)
})

test("editing a row back to its original value clears it from dirty", () => {
  const { result } = setup([row("r1", "x")], { isEqual: sameA })
  act(() => {
    result.current.grid.setCell("r1", "a", cell("y"))
  })
  expect(result.current.changes.isDirty).toBe(true)
  act(() => {
    result.current.grid.setCell("r1", "a", cell("x"))
  })
  expect(result.current.changes.isDirty).toBe(false)
})

test("an existing row deleted while its update is saving is still a delete (#496)", () => {
  const { result } = setup([row("r1", "x"), row("r2", "y")])
  act(() => result.current.grid.setCell("r1", "a", cell("saved")))
  const sent = result.current.changes.getChangeSet()
  act(() => result.current.grid.removeRow("r1"))
  act(() => result.current.changes.reconcile({ succeededIds: ["r1"], sent }))
  expect(result.current.changes.getChangeSet().deleted).toEqual(["r1"])

  // The next save sends that delete; then the grid is clean.
  const next = result.current.changes.getChangeSet()
  act(() =>
    result.current.changes.reconcile({ succeededIds: ["r1"], sent: next }),
  )
  expect(result.current.changes.isDirty).toBe(false)
  expect(result.current.changes.getChangeSet().deleted).toEqual([])
})

test("a new row deleted while its create is saving becomes a delete (#496)", () => {
  const { result } = setup([row("r1", "x")])
  let id = ""
  act(() => {
    id = result.current.grid.addRows(1)[0]!.id
  })
  const sent = result.current.changes.getChangeSet()
  act(() => result.current.grid.removeRow(id))
  act(() => result.current.changes.reconcile({ succeededIds: [id], sent }))
  expect(result.current.changes.isDirty).toBe(true)
  expect(result.current.changes.getChangeSet().deleted).toEqual([id])
})

test("undoing a delete while it is saving makes the row a create again", () => {
  const { result } = setup([row("r1", "x"), row("r2", "y")], { isEqual: sameA })
  act(() => result.current.grid.removeRow("r1"))
  const sent = result.current.changes.getChangeSet()
  expect(sent.deleted).toEqual(["r1"])
  act(() => result.current.grid.undo())
  act(() => result.current.changes.reconcile({ succeededIds: ["r1"], sent }))

  // The server no longer has r1, but the grid shows it: the next save sends it.
  expect(result.current.changes.isDirty).toBe(true)
  const next = result.current.changes.getChangeSet()
  expect(next.created.map(r => r.id)).toEqual(["r1"])
  expect(next.updated).toEqual([])
  expect(next.deleted).toEqual([])
  act(() =>
    result.current.changes.reconcile({ succeededIds: ["r1"], sent: next }),
  )
  expect(result.current.changes.isDirty).toBe(false)
})

/** A save handler: `changes` is the one from the render that clicked Save. */
test("reconcile sees what changed during the save, though the handler is older", () => {
  const { result } = setup([row("r1", "x"), row("r2", "y")], { isEqual: sameA })
  act(() => result.current.grid.removeRow("r1"))
  act(() => result.current.grid.setCell("r2", "a", cell("saved")))
  const { changes } = result.current
  const sent = changes.getChangeSet()

  // While the request is in flight: type in r2, then bring r1 back.
  act(() => result.current.grid.setCell("r2", "a", cell("typed-during-save")))
  act(() => {
    result.current.grid.undo()
    result.current.grid.undo()
    result.current.grid.undo()
  })
  act(() => result.current.grid.setCell("r2", "a", cell("typed-during-save")))
  act(() => changes.reconcile({ succeededIds: ["r1", "r2"], sent }))

  const next = result.current.changes.getChangeSet()
  expect(next.created.map(r => r.id)).toEqual(["r1"])
  expect(next.updated.map(r => (r.a as CellState<string>).raw)).toEqual([
    "typed-during-save",
  ])
  expect([...result.current.changes.dirtyRowIds].sort()).toEqual(["r1", "r2"])
})

test("a render React throws away is not read by reconcile", async () => {
  const initialRows = [row("r1", "a"), row("r2", "b")]
  const never = new Promise<void>(() => {})
  let changes!: GridChanges<GridRow>
  let setDiscarded!: (value: boolean) => void
  let discardedRenders = 0

  function Probe() {
    const [discarded, set] = React.useState(false)
    setDiscarded = set
    const grid = useDataGrid<GridRow>({
      columnIds: ["a"],
      createEmptyRow,
      initialRows,
    })
    const current = useGridChanges(discarded ? { ...grid, rows: [] } : grid, {
      initialRows,
    })
    if (discarded) {
      discardedRenders++
      React.use(never) // suspends the transition, so this never commits
    }
    React.useEffect(() => {
      changes = current
    })
    return null
  }

  render(
    <React.Suspense>
      <Probe />
    </React.Suspense>,
  )
  await act(async () => React.startTransition(() => setDiscarded(true)))
  expect(discardedRenders).toBeGreaterThan(0)

  act(() =>
    changes.reconcile({
      succeededIds: ["r1"],
      sent: { created: [], updated: [initialRows[0]!] },
    }),
  )
  expect(changes.getChangeSet().deleted).toEqual([])
})

test("reconcile uses the isEqual of the latest render", () => {
  const initialRows = [row("r1", "a")]
  const { result, rerender } = renderHook(
    ({ byValue }: { byValue: boolean }) => {
      const grid = useDataGrid<GridRow>({
        columnIds: ["a"],
        createEmptyRow,
        initialRows,
      })
      const isEqual = (a: GridRow, b: GridRow) =>
        byValue
          ? (a.a as CellState<string>).raw === (b.a as CellState<string>).raw
          : a === b
      return { grid, changes: useGridChanges(grid, { initialRows, isEqual }) }
    },
    { initialProps: { byValue: false } },
  )
  act(() => result.current.grid.setCell("r1", "a", cell("x")))
  const sent = result.current.changes.getChangeSet()
  // Edited away and back while the save runs: a new row with the same value.
  act(() => result.current.grid.setCell("r1", "a", cell("y")))
  act(() => result.current.grid.setCell("r1", "a", cell("x")))
  // The save handler holds the function of the render it started in.
  const { reconcile } = result.current.changes
  rerender({ byValue: true })

  act(() => reconcile({ succeededIds: ["r1"], sent }))
  expect(result.current.changes.isDirty).toBe(false)
})
