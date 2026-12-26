import type { Component, ComponentProps } from "svelte"
import { fireEvent, render } from "@testing-library/svelte"
import GridTextCell from "#lib/components/niko-table/grid/cells/grid-text-cell.svelte"
import {
  useDataGrid,
  type UseDataGridOptions,
} from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
import type { GridRow } from "#lib/components/niko-table/grid/types/grid-cell.js"
import Grid, { type Piece } from "../fixtures/Grid.svelte"
import { gridRows, resolveCell } from "./values"

export * from "./values"

export const piece = <Props extends Record<string, unknown>>(
  component: Component<Props>,
  props = {} as Props,
): Piece => ({ component: component as unknown as Piece["component"], props })

export type MountGridOptions = Partial<
  Omit<ComponentProps<typeof Grid>, "grid">
> & {
  rows?: GridRow[]
  options?: Partial<UseDataGridOptions<GridRow>>
}

export function mountGrid({
  rows = gridRows(3),
  ids = ["a", "b"],
  cell = piece(GridTextCell, { resolveCell }),
  options = {},
  ...props
}: MountGridOptions = {}) {
  const grid = useDataGrid<GridRow>({
    columnIds: ids,
    createEmptyRow: id => ({ id }),
    initialRows: rows,
    ...options,
  })
  const view = render(Grid, { grid, ids, cell, ...props })
  const cellAt = (key: string) => {
    const element = [
      ...view.container.querySelectorAll<HTMLElement>("[data-cell]"),
    ].find(el => el.dataset.cell === key)
    if (!element) throw new Error(`No cell ${key}`)
    return element
  }
  const root = () =>
    view.container.querySelector<HTMLElement>("[data-slot=data-grid]")!
  return {
    ...view,
    grid,
    root,
    cell: cellAt,
    text: (key: string) => cellAt(key).textContent?.trim(),
    active: () =>
      grid.focusedCell &&
      `${grid.focusedCell.rowId}:${grid.focusedCell.columnId}`,
    async click(key: string, init: MouseEventInit = {}) {
      await fireEvent.mouseDown(cellAt(key), { button: 0, ...init })
      await fireEvent.mouseUp(window)
    },
    /** A key where the browser's own focus is, or on the grid. */
    async press(key: string, init: KeyboardEventInit = {}) {
      const at = document.activeElement
      const target = at && root().contains(at) ? at : root()
      await fireEvent.keyDown(target, { key, ...init })
    },
    edit: (key: string) => fireEvent.dblClick(cellAt(key)),
    input: (key: string) => cellAt(key).querySelector("input"),
  }
}
export const type = (input: HTMLInputElement, value: string) =>
  fireEvent.input(input, { target: { value } })
