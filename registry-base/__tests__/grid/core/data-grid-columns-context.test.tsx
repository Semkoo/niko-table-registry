import { act, render } from "@testing-library/react"
import * as React from "react"
import { expect, test } from "vitest"

import { DataGridColumns } from "@/components/niko-table/grid/core/data-grid-columns-context"
import {
  DataGridInternalsProvider,
  type DataGridInternals,
  type GridEnv,
} from "@/components/niko-table/grid/core/data-grid-features"
import {
  useDataGrid,
  type UseDataGrid,
} from "@/components/niko-table/grid/hooks/use-data-grid"
import {
  useGridColumns,
  type GridColumnsApi,
} from "@/components/niko-table/grid/hooks/use-grid-columns"
import type {
  CellState,
  GridRow,
} from "@/components/niko-table/grid/types/grid-cell"

const validCell = (raw: string): CellState<string> => ({
  raw,
  value: raw,
  status: "valid",
})

test("undo after a column type change keeps revalidated cells invalid", () => {
  let grid!: UseDataGrid<GridRow>
  let columns!: GridColumnsApi

  function Harness() {
    const currentColumns = useGridColumns({
      initialColumns: [
        { id: "x", label: "X", type: "text" },
        { id: "y", label: "Y", type: "text" },
      ],
    })
    const currentGrid = useDataGrid<GridRow>({
      columnIds: currentColumns.columnIds,
      createEmptyRow: id => ({ id }),
      initialRows: [
        {
          id: "row-1",
          x: validCell("old"),
          y: validCell("foo"),
        },
      ],
      initialRowCount: 0,
    })
    const wrapperRef = React.useRef<HTMLDivElement>(null)
    const pointerRef = React.useRef({ x: 0, y: 0 })
    const envRef = React.useRef<GridEnv>({
      orderedRows: [],
      columnIds: currentColumns.columnIds,
      displayIndexOf: () => undefined,
      grid: currentGrid,
      selectionBounds: null,
    })
    const orderedRows = currentGrid.rows.map(row => ({
      id: row.id,
      original: row,
    }))
    envRef.current = {
      orderedRows,
      columnIds: currentColumns.columnIds,
      displayIndexOf: id => orderedRows.findIndex(row => row.id === id),
      grid: currentGrid,
      selectionBounds: null,
    }
    const internals: DataGridInternals = {
      ...envRef.current,
      getDisplayRow: i => orderedRows[i]?.original,
      selectRange: () => {},
      clearSelection: () => {},
      wrapperRef,
      pointerRef,
      envRef,
    }

    grid = currentGrid
    columns = currentColumns

    return (
      <DataGridInternalsProvider value={internals}>
        <DataGridColumns
          value={columns}
          resolveCell={(_columnId, raw) => ({
            raw,
            value: null,
            status: "invalid",
            error: "Expected a number",
          })}
        >
          <div />
        </DataGridColumns>
      </DataGridInternalsProvider>
    )
  }

  render(<Harness />)

  act(() => grid.setCell("row-1", "x", validCell("edited")))
  act(() => columns.setColumnType("y", "number"))

  expect((grid.rows[0]!.y as CellState<string>).status).toBe("invalid")
  expect(grid.canUndo).toBe(true)

  act(() => grid.undo())

  expect((grid.rows[0]!.x as CellState<string>).raw).toBe("old")
  expect((grid.rows[0]!.y as CellState<string>).status).toBe("invalid")
  expect(grid.canUndo).toBe(false)

  act(() => grid.redo())

  expect((grid.rows[0]!.x as CellState<string>).raw).toBe("edited")
  expect((grid.rows[0]!.y as CellState<string>).status).toBe("invalid")
})
