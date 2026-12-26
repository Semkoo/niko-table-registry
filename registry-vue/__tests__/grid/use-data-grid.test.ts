import { describe, expect, it } from "vitest"
import { nextTick, ref, shallowRef, watch, type Ref } from "vue"
import { useDataGrid } from "@/components/niko-table/grid/lib/use-data-grid"
import type { DataTableColumns } from "@/components/niko-table/types"
import type {
  CellState,
  GridRow,
} from "@/components/niko-table/grid/types/grid-cell"

const cell = (raw: string): CellState<string> => ({
  raw,
  value: raw || null,
  status: raw ? "valid" : "empty",
})
const createEmptyRow = (id: string): GridRow => ({ id })
const row = (id: string, raw: string): GridRow => ({ id, a: cell(raw) })
const rowsOf = (count: number) =>
  Array.from({ length: count }, (_, i) => row(`r${i + 1}`, String(i + 1)))

function setup(initialRows?: GridRow[], options = {}) {
  let n = 0
  return useDataGrid({
    columnIds: ["a"],
    createEmptyRow,
    initialRows,
    makeId: () => `n${n++}`,
    ...options,
  })
}
const raws = (grid: { rows: GridRow[] }) =>
  grid.rows.map(r => `${r.id}=${(r.a as CellState<string> | undefined)?.raw}`)

describe("the rows", () => {
  it("starts with blank rows whose ids are the same on the server", () => {
    expect(setup().rows.map(r => r.id)).toEqual([
      "row-0",
      "row-1",
      "row-2",
      "row-3",
      "row-4",
    ])
  })

  it("changes only the row that was edited", () => {
    const grid = setup(rowsOf(2))
    const [, second] = grid.rows
    grid.setCell("r1", "a", cell("x"))
    expect(raws(grid)).toEqual(["r1=x", "r2=2"])
    expect(grid.rows[1]).toBe(second)
    expect(grid.lastCommit).toEqual({ kind: "set", ids: ["r1"], seq: 1 })
  })

  it("adds and inserts rows up to maxRows", () => {
    const grid = setup(rowsOf(2), { maxRows: 5 })
    expect(grid.addRows(1).map(r => r.id)).toEqual(["n0"])
    grid.insertRows("r2", "above", 1)
    grid.insertRows("r2", "below", 5)
    expect(grid.rows.map(r => r.id)).toEqual(["r1", "n1", "r2", "n2", "n0"])
    expect(grid.addRows(1)).toEqual([])
  })

  it("leaves one blank row in place of the last one", () => {
    for (const remove of ["one", "many"]) {
      const grid = setup(rowsOf(1))
      if (remove === "one") grid.removeRow("r1")
      else grid.removeRows(["r1"])
      expect(grid.rows).toEqual([{ id: "n0" }])
    }
  })

  it("clears to as many blank rows as it started with", () => {
    const grid = setup(rowsOf(3))
    grid.addRows(2)
    grid.clearAll()
    expect(grid.rows).toHaveLength(3)
    expect(grid.lastCommit?.kind).toBe("reset")
  })

  it("keeps rows loaded past maxRows, and does not grow past it", () => {
    const grid = setup(rowsOf(500))
    grid.updateRows(rows => rows.map((r, i) => (i ? r : row(r.id, "x"))))
    expect(grid.rows).toHaveLength(500)
    grid.updateRows(rows => [...rows, { id: "extra" }])
    expect(grid.rows).toHaveLength(500)
  })

  it("lets go of the cells of rows that are gone", () => {
    const grid = setup(rowsOf(2))
    grid.addRows(1)
    grid.startEditing({ rowId: "n0", columnId: "a" })
    grid.undo()
    expect(grid.focusedCell).toBeNull()
    expect(grid.selectionAnchor).toBeNull()
    expect(grid.editingCell).toBeNull()
  })
})

describe("the rows in a ref of the parent", () => {
  it("writes edits to it and takes over what the parent puts in", () => {
    const rows = shallowRef(rowsOf(2))
    const grid = useDataGrid({ rows, columnIds: ["a"], createEmptyRow })
    grid.setCell("r1", "a", cell("x"))
    expect(raws({ rows: rows.value })).toEqual(["r1=x", "r2=2"])

    rows.value = [...rows.value, row("r3", "3")]
    expect(raws(grid)).toEqual(["r1=x", "r2=2", "r3=3"])
    grid.undo()
    expect(raws(grid)).toEqual(["r1=1", "r2=2", "r3=3"])
  })

  it("does not loop on a deep ref", () => {
    const rows = ref(rowsOf(1)) as Ref<GridRow[]>
    const grid = useDataGrid({ rows, columnIds: ["a"], createEmptyRow })
    grid.setCell("r1", "a", cell("x"))
    expect(grid.lastCommit?.seq).toBe(1)
    expect(raws(grid)).toEqual(["r1=x"])
  })
})

describe("undo and redo", () => {
  it("goes back and forward, and a new edit drops the redo steps", () => {
    const grid = setup(rowsOf(1))
    grid.setCell("r1", "a", cell("x"))
    grid.setCell("r1", "a", cell("y"))
    grid.undo()
    expect(raws(grid)).toEqual(["r1=x"])
    grid.redo()
    expect(raws(grid)).toEqual(["r1=y"])
    grid.undo()
    grid.setCell("r1", "a", cell("z"))
    expect(grid.canRedo).toBe(false)
  })

  it("keeps fewer steps for very large grids", () => {
    const grid = setup(rowsOf(200_000), { maxRows: 1_000_000 })
    for (let i = 0; i < 60; i++) grid.setCell("r1", "a", cell(`e${i}`))
    let undos = 0
    for (; grid.canUndo; undos++) grid.undo()
    // A budget of 10M rows / 200k rows.
    expect(undos).toBe(50)
  })
})

describe("a change that is no undo step", () => {
  const settle = { history: false }

  it("does nothing when every row comes back as it was", () => {
    const grid = setup(rowsOf(1))
    grid.setCell("r1", "a", cell("x"))
    grid.updateRows(rows => rows.map(r => r), settle)
    expect(grid.lastCommit?.seq).toBe(1)
  })

  it("does not make a watcher on lastCommit loop", async () => {
    const grid = setup(rowsOf(1))
    let runs = 0
    watch(
      () => grid.lastCommit,
      () => {
        runs++
        grid.updateRows(
          rows =>
            rows.map(r =>
              r.b ? r : ({ ...r, b: cell("checked") } as GridRow),
            ),
          settle,
        )
      },
    )
    grid.setCell("r1", "a", cell("x"))
    await nextTick()
    await nextTick()
    expect(runs).toBe(2)
    grid.undo()
    expect(raws(grid)).toEqual(["r1=1"])
  })

  it("keeps rows loaded after an edit when the edit is undone", () => {
    const grid = setup(rowsOf(1))
    grid.setCell("r1", "a", cell("x"))
    grid.updateRows(rows => [...rows, row("r2", "2")], settle)
    grid.undo()
    expect(raws(grid)).toEqual(["r1=1", "r2=2"])
    expect(grid.canUndo).toBe(false)
    grid.redo()
    expect(raws(grid)).toEqual(["r1=x", "r2=2"])
  })

  it("trims the undo steps to the row budget when it loads rows", () => {
    const grid = setup(rowsOf(1), { maxRows: 200_000 })
    for (let i = 0; i < 100; i++) grid.setCell("r1", "a", cell(`e${i}`))
    const loaded = Array.from({ length: 149_999 }, (_, i) => ({ id: `l${i}` }))
    grid.updateRows(rows => [...rows, ...loaded], settle)
    let undos = 0
    for (; grid.canUndo; undos++) grid.undo()
    expect(undos).toBe(66)
    expect(grid.rows).toHaveLength(150_000)
  })
})

describe("the active cell", () => {
  it("keeps the range when typing starts in it", () => {
    const grid = setup(rowsOf(3))
    grid.selectCell({ rowId: "r1", columnId: "a" })
    grid.extendSelectionTo({ rowId: "r2", columnId: "a" })
    grid.startEditing({ rowId: "r2", columnId: "a" }, "x")
    expect(grid.selectionAnchor?.rowId).toBe("r1")
    expect(grid.editSeed).toBe("x")
    grid.startEditing({ rowId: "r3", columnId: "a" })
    expect(grid.selectionAnchor?.rowId).toBe("r3")
    expect(grid.editSeed).toBeNull()
  })
})

it("takes GridRow as its rows when it is not told", () => {
  const grid = useDataGrid({
    columnIds: ["a"],
    createEmptyRow: id => ({ id }),
  })
  const columns: DataTableColumns<GridRow> = [{ id: "a", header: "A" }]
  const rows: GridRow[] = grid.rows
  expect([rows.length, columns.length]).toEqual([5, 1])
  // Would not type-check if the row were only `{ id: string }`.
  expect(grid.rows[0]!["a"]).toBeUndefined()
})

it("starts its undo steps over when the parent gives other rows", () => {
  const rows = shallowRef([row("r1", "1")])
  const grid = useDataGrid({ rows, columnIds: ["a"], createEmptyRow })
  grid.setCell("r1", "a", cell("x"))
  rows.value = [row("other", "2")]
  expect(grid.canUndo).toBe(false)
})
