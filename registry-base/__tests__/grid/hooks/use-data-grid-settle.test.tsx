import { act, renderHook } from "@testing-library/react"
import { expect, test } from "vitest"

import type {
  CellState,
  GridRow,
} from "@/components/niko-table/grid/types/grid-cell"
import { useDataGrid } from "@/components/niko-table/grid/hooks/use-data-grid"

const cell = (
  raw: string,
  status: CellState<string>["status"] = "valid",
): CellState<string> => ({
  raw,
  value: raw || null,
  status,
  error: status === "invalid" ? "bad" : undefined,
})

const createEmptyRow = (id: string): GridRow => ({ id })

test("settle with unchanged row refs does not bump lastCommit.seq (no loop)", () => {
  let n = 0
  const { result } = renderHook(() =>
    useDataGrid<GridRow>({
      columnIds: ["a", "b"],
      createEmptyRow,
      initialRows: [{ id: "r1", a: cell("1"), b: cell("2") }],
      initialRowCount: 0,
      makeId: () => `n${n++}`,
    }),
  )

  act(() => {
    result.current.setCell("r1", "a", cell("edited"))
  })
  const seqAfterEdit = result.current.lastCommit!.seq

  act(() => {
    result.current.updateRows(
      rows =>
        rows.map(row => {
          // Same refs when nothing to settle — maps to a new array.
          return row
        }),
      { history: false },
    )
  })

  expect(result.current.lastCommit!.seq).toBe(seqAfterEdit)
})

test("settle that changes a row bumps lastCommit once", () => {
  let n = 0
  const { result } = renderHook(() =>
    useDataGrid<GridRow>({
      columnIds: ["a", "b"],
      createEmptyRow,
      initialRows: [{ id: "r1", a: cell("1"), b: cell("2") }],
      initialRowCount: 0,
      makeId: () => `n${n++}`,
    }),
  )

  act(() => {
    result.current.setCell("r1", "a", cell("edited"))
  })
  const seqAfterEdit = result.current.lastCommit!.seq

  act(() => {
    result.current.updateRows(
      rows =>
        rows.map(row => ({
          ...row,
          b: cell("settled", "invalid"),
        })),
      { history: false },
    )
  })

  expect(result.current.lastCommit!.seq).toBe(seqAfterEdit + 1)
  expect(result.current.canUndo).toBe(true)
  // Settle must not push an undo entry — undoing should revert the setCell, not the settle.
  act(() => {
    result.current.undo()
  })
  expect((result.current.rows[0]!.a as CellState<string>).raw).toBe("1")
})

test("non-history reset keeps meaningful undo steps", () => {
  const { result } = renderHook(() =>
    useDataGrid<GridRow>({
      columnIds: ["a"],
      createEmptyRow,
      initialRows: [{ id: "r1", a: cell("1") }],
      initialRowCount: 0,
    }),
  )

  act(() => {
    result.current.setCell("r1", "a", cell("edited-1"))
  })
  act(() => {
    result.current.setCell("r1", "a", cell("edited-2"))
  })
  act(() => {
    result.current.updateRows(() => [{ id: "r1", a: cell("1") }], {
      history: false,
    })
  })

  expect((result.current.rows[0]!.a as CellState<string>).raw).toBe("1")
  expect(result.current.canUndo).toBe(true)

  act(() => {
    result.current.undo()
  })
  expect((result.current.rows[0]!.a as CellState<string>).raw).toBe("edited-1")

  act(() => {
    result.current.undo()
  })
  expect((result.current.rows[0]!.a as CellState<string>).raw).toBe("1")
})

test("rows loaded after an edit survive undo, and undo/redo still work", () => {
  const { result } = renderHook(() =>
    useDataGrid<GridRow>({
      columnIds: ["a"],
      createEmptyRow,
      initialRows: [{ id: "r1", a: cell("1") }],
      initialRowCount: 0,
    }),
  )

  act(() => {
    result.current.setCell("r1", "a", cell("edited"))
  })
  // A server page load merges new rows without an undo step.
  act(() => {
    result.current.updateRows(rows => [...rows, { id: "r2", a: cell("2") }], {
      history: false,
    })
  })
  act(() => {
    result.current.undo()
  })

  // Undo reverts the edit and keeps the loaded row.
  const raw = () =>
    result.current.rows.map(r => `${r.id}=${(r.a as CellState<string>).raw}`)
  expect(raw()).toEqual(["r1=1", "r2=2"])
  expect(result.current.canUndo).toBe(false)

  act(() => {
    result.current.redo()
  })
  expect(raw()).toEqual(["r1=edited", "r2=2"])
})

test("typing into the focused cell keeps the selected range", () => {
  const { result } = renderHook(() =>
    useDataGrid<GridRow>({
      columnIds: ["a"],
      createEmptyRow,
      initialRows: [
        { id: "r1", a: cell("1") },
        { id: "r2", a: cell("2") },
        { id: "r3", a: cell("3") },
      ],
      initialRowCount: 0,
    }),
  )
  act(() => {
    result.current.selectCell({ rowId: "r1", columnId: "a" })
  })
  act(() => {
    result.current.extendSelectionTo({ rowId: "r2", columnId: "a" })
  })
  // Typing starts the editor on the focused (moving) corner.
  act(() => {
    result.current.startEditing({ rowId: "r2", columnId: "a" }, "x")
  })
  expect(result.current.selectionAnchor).toEqual({ rowId: "r1", columnId: "a" })

  // Editing a different cell collapses the range onto it.
  act(() => {
    result.current.startEditing({ rowId: "r3", columnId: "a" })
  })
  expect(result.current.selectionAnchor).toEqual({ rowId: "r3", columnId: "a" })
})

test("undo depth shrinks for very large grids", () => {
  const rows = Array.from({ length: 200_000 }, (_, i) => ({
    id: `r${i}`,
    a: cell(String(i)),
  }))
  const { result } = renderHook(() =>
    useDataGrid<GridRow>({
      columnIds: ["a"],
      createEmptyRow,
      initialRows: rows,
      initialRowCount: 0,
      maxRows: 1_000_000,
    }),
  )
  for (let i = 0; i < 60; i++) {
    act(() => {
      result.current.setCell("r0", "a", cell(`e${i}`))
    })
  }
  // 10M row budget / 200k rows = 50 steps.
  let undos = 0
  while (result.current.canUndo) {
    act(() => {
      result.current.undo()
    })
    undos++
  }
  expect(undos).toBe(50)
})

test("removeRow and removeRows both leave one blank row for the last row", () => {
  for (const remove of ["one", "many"] as const) {
    const { result } = renderHook(() =>
      useDataGrid<GridRow>({
        columnIds: ["a"],
        createEmptyRow,
        initialRows: [{ id: "only", a: cell("x") }],
        initialRowCount: 0,
      }),
    )
    act(() =>
      remove === "one"
        ? result.current.removeRow("only")
        : result.current.removeRows(["only"]),
    )
    expect(result.current.rows).toHaveLength(1)
    expect(result.current.rows[0]!.id).not.toBe("only")
    expect(result.current.rows[0]!.a).toBeUndefined()
  }
})

test("a settle that loads rows trims undo history to the row budget first", () => {
  let n = 0
  const { result } = renderHook(() =>
    useDataGrid<GridRow>({
      columnIds: ["a"],
      createEmptyRow,
      initialRows: [{ id: "r1", a: cell("0") }],
      initialRowCount: 0,
      maxRows: 200_000,
      makeId: () => `n${n++}`,
    }),
  )
  for (let i = 1; i <= 100; i++) {
    act(() => result.current.setCell("r1", "a", cell(String(i))))
  }
  // 150,000 rows: the 10,000,000 row budget keeps 66 snapshots, not 100.
  const loaded: GridRow[] = Array.from({ length: 149_999 }, (_, i) => ({
    id: `l${i}`,
  }))
  act(() => {
    result.current.updateRows(rows => [...rows, ...loaded], { history: false })
  })
  let undos = 0
  while (result.current.canUndo) {
    act(() => result.current.undo())
    undos++
  }
  expect(undos).toBe(66)
  // Undo kept the loaded rows.
  expect(result.current.rows).toHaveLength(150_000)
})

test("rows loaded past maxRows survive a bulk edit, and the grid still cannot grow (#497)", () => {
  const rows = Array.from({ length: 500 }, (_, i) => ({
    id: `r${i}`,
    a: cell("x"),
  }))
  // `maxRows` left at its default of 200.
  const { result } = renderHook(() =>
    useDataGrid<GridRow>({
      columnIds: ["a"],
      createEmptyRow,
      initialRows: rows,
    }),
  )
  act(() =>
    result.current.updateRows(prev =>
      prev.map((r, i) => (i === 0 ? { ...r, a: cell("edited") } : r)),
    ),
  )
  expect(result.current.rows).toHaveLength(500)
  act(() => result.current.updateRows(prev => [...prev, { id: "extra" }]))
  expect(result.current.rows).toHaveLength(500)
})
