import { act, renderHook } from "@testing-library/react"
import * as React from "react"
import { expect, test } from "vitest"

import type { GridRow } from "@/components/niko-table/grid/types/grid-cell"
import { useDataGrid } from "@/components/niko-table/grid/hooks/use-data-grid"
import { useGridNavigation } from "@/components/niko-table/grid/hooks/use-grid-navigation"

function setup(visibleIds: string[], isFiltered = visibleIds.length < 2) {
  return renderHook(() => {
    const grid = useDataGrid<GridRow>({
      columnIds: ["a", "b"],
      createEmptyRow: id => ({ id }),
      initialRows: [{ id: "r1" }, { id: "r2" }],
      initialRowCount: 0,
    })
    const orderedRows = grid.rows
      .filter(r => visibleIds.includes(r.id) || !["r1", "r2"].includes(r.id))
      .map(r => ({ id: r.id, original: r }))
    const nav = useGridNavigation({
      grid,
      orderedRows,
      columnIds: ["a", "b"],
      displayIndexOf: id => {
        const i = orderedRows.findIndex(r => r.id === id)
        return i < 0 ? undefined : i
      },
      focusedCell: grid.focusedCell,
      isFiltered,
      wrapperRef: React.createRef(),
    })
    return { grid, nav }
  })
}

test("Tab off the last cell appends a row when nothing is filtered", () => {
  const { result } = setup(["r1", "r2"])
  act(() => result.current.grid.selectCell({ rowId: "r2", columnId: "b" }))
  act(() => result.current.nav.tabNext(false))
  expect(result.current.grid.rows).toHaveLength(3)
})

test("Tab off the last visible cell under a filter adds no hidden row", () => {
  const { result } = setup(["r1"])
  act(() => result.current.grid.selectCell({ rowId: "r1", columnId: "b" }))
  act(() => result.current.nav.tabNext(false))
  expect(result.current.grid.rows).toHaveLength(2)
  expect(result.current.grid.focusedCell).toEqual({
    rowId: "r1",
    columnId: "b",
  })
})

test("Tab off the last cell adds no row under a filter every row matches", () => {
  const { result } = setup(["r1", "r2"], true)
  act(() => result.current.grid.selectCell({ rowId: "r2", columnId: "b" }))
  act(() => result.current.nav.tabNext(false))
  expect(result.current.grid.rows).toHaveLength(2)
  expect(result.current.grid.focusedCell).toEqual({
    rowId: "r2",
    columnId: "b",
  })
})

test("Shift+Tab on the first cell stays there", () => {
  const { result } = setup(["r1", "r2"])
  act(() => result.current.grid.selectCell({ rowId: "r1", columnId: "a" }))
  act(() => result.current.nav.tabNext(true))
  expect(result.current.grid.focusedCell).toEqual({
    rowId: "r1",
    columnId: "a",
  })
})

test("Shift+Tab on a later row's first cell wraps to the row above", () => {
  const { result } = setup(["r1", "r2"])
  act(() => result.current.grid.selectCell({ rowId: "r2", columnId: "a" }))
  act(() => result.current.nav.tabNext(true))
  expect(result.current.grid.focusedCell).toEqual({
    rowId: "r1",
    columnId: "b",
  })
})
