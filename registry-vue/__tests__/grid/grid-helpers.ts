import type { Component } from "vue"
import { fireEvent } from "@testing-library/vue"
import { mountTemplate } from "../helpers"
import DataGrid from "@/components/niko-table/grid/core/DataGrid.vue"
import DataGridCell from "@/components/niko-table/grid/core/DataGridCell.vue"
import GridTextCell from "@/components/niko-table/grid/cells/GridTextCell.vue"
import {
  useDataGrid,
  type DataGridState,
  type UseDataGridOptions,
} from "@/components/niko-table/grid/lib/use-data-grid"
import type {
  CellState,
  GridRow,
} from "@/components/niko-table/grid/types/grid-cell"

export const valid = (raw: string): CellState<string> => ({
  raw,
  value: raw,
  status: "valid",
})
export const resolveCell = (_columnId: string, raw: string) =>
  raw ? valid(raw) : { raw: "", value: null, status: "empty" as const }

/** `count` rows of `ids`: `a0`, `b0`, … */
export const gridRows = (count: number, ids = ["a", "b"]): GridRow[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `r${i}`,
    ...Object.fromEntries(ids.map(id => [id, valid(`${id}${i}`)])),
  }))

export const rawOf = (row: GridRow | undefined, id: string) =>
  (row?.[id] as CellState<string> | undefined)?.raw

/**
 * Vue drops an event for a listener it added in the same millisecond. No one
 * types that fast, but a test does.
 */
const settle = () => new Promise(done => setTimeout(done, 2))

export interface MountGridOptions {
  rows?: GridRow[]
  ids?: string[]
  /** The kind of cell, in every column. */
  cell?: string
  /** Pieces inside `DataGrid`, before the table. */
  pieces?: string
  body?: string
  root?: string
  gridAttrs?: string
  setup?: () => Record<string, unknown>
  components?: Record<string, Component>
  options?: Partial<UseDataGridOptions<GridRow>>
}

export function mountGrid({
  rows = gridRows(3),
  ids = ["a", "b"],
  cell = `<GridTextCell :resolve-cell="resolveCell" />`,
  pieces = "",
  body = "<DataTableHeader /><DataTableBody />",
  root = "",
  gridAttrs = "",
  setup = () => ({}),
  components = {},
  options = {},
}: MountGridOptions = {}) {
  let grid!: DataGridState<GridRow>
  const slots = ids
    .map(
      id => `<template #${id}-cell="{ row }">
        <DataGridCell :row="row.original" column-id="${id}">${cell}</DataGridCell>
      </template>`,
    )
    .join("")
  const view = mountTemplate(
    `<DataTableRoot :data="grid.rows" :columns="columns" ${root}>
      <DataGrid :grid="grid" ${gridAttrs}>
        ${pieces}
        <DataTable>${body}</DataTable>
      </DataGrid>
      ${slots}
    </DataTableRoot>`,
    () => {
      grid = useDataGrid<GridRow>({
        columnIds: ids,
        createEmptyRow: id => ({ id }),
        initialRows: rows,
        ...options,
      })
      const columns = ids.map(id => ({
        id,
        accessorFn: (row: GridRow) => rawOf(row, id) ?? "",
        header: id,
      }))
      return { grid, columns, resolveCell, ...setup() }
    },
    { DataGrid, DataGridCell, GridTextCell, ...components },
  )
  const cellAt = (key: string) => {
    const element = [
      ...view.container.querySelectorAll<HTMLElement>("[data-cell]"),
    ].find(el => el.dataset.cell === key)
    if (!element) throw new Error(`No cell ${key}`)
    return element
  }
  const focusTarget = () => {
    const at = grid.focusedCell
    return at
      ? cellAt(`${at.rowId}:${at.columnId}`)
      : view.getAllByRole("grid")[0]!
  }
  return {
    ...view,
    grid,
    cell: cellAt,
    text: (key: string) => cellAt(key).textContent?.trim(),
    active: () =>
      grid.focusedCell &&
      `${grid.focusedCell.rowId}:${grid.focusedCell.columnId}`,
    async click(key: string, init: MouseEventInit = {}) {
      await fireEvent.mouseDown(cellAt(key), { button: 0, ...init })
      await fireEvent.mouseUp(window)
    },
    /** A key on the active cell, as the browser sends it. */
    async press(key: string, init: KeyboardEventInit = {}) {
      await fireEvent.keyDown(focusTarget(), { key, ...init })
      await settle()
    },
    async edit(key: string) {
      await fireEvent.dblClick(cellAt(key))
      await settle()
    },
    input: (key: string) => cellAt(key).querySelector("input"),
  }
}
