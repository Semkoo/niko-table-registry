/** Cell editors and ids: IME input, custom `truthy` values, quotes in row ids. */
import { act, fireEvent, render, screen } from "@testing-library/react"
import { expect, test, vi } from "vitest"

import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTableBody } from "@/components/niko-table/core/data-table-structure"
import type { DataTableColumnDef } from "@/components/niko-table/types"
import { GridCheckboxCell } from "@/components/niko-table/grid/cells/grid-checkbox-cell"
import { GridTextCell } from "@/components/niko-table/grid/cells/grid-text-cell"
import { DataGrid } from "@/components/niko-table/grid/core/data-grid"
import { DataGridCell } from "@/components/niko-table/grid/core/data-grid-context"
import {
  useDataGrid,
  type UseDataGrid,
} from "@/components/niko-table/grid/hooks/use-data-grid"
import type { GridRow } from "@/components/niko-table/grid/types/grid-cell"

const base = {
  isFocused: true,
  isSelected: false,
  onEditingChange: () => {},
}

test("Enter that confirms IME text does not commit the cell", () => {
  const onCommit = vi.fn()
  render(
    <GridTextCell
      {...base}
      isEditing
      cell={{ raw: "", value: null, status: "empty" }}
      resolve={raw => ({ raw, value: raw, status: "valid" })}
      onCommit={onCommit}
    />,
  )
  const input = screen.getByRole("textbox")
  fireEvent.change(input, { target: { value: "にほん" } })
  fireEvent.keyDown(input, { key: "Enter", isComposing: true })
  // Safari ends the composition first and marks the key with 229.
  fireEvent.keyDown(input, { key: "Enter", keyCode: 229 })
  expect(onCommit).not.toHaveBeenCalled()
  fireEvent.keyDown(input, { key: "Enter", keyCode: 13 })
  expect(onCommit).toHaveBeenCalledTimes(1)
})

test.each([
  [undefined, "true"],
  [["Y"], "Y"],
])("checkbox with truthy %j stores %j when ticked", (truthy, raw) => {
  const onCommit = vi.fn()
  render(
    <GridCheckboxCell
      {...base}
      isEditing={false}
      truthy={truthy}
      cell={{ raw: "", value: null, status: "empty" }}
      onCommit={onCommit}
    />,
  )
  fireEvent.click(screen.getByRole("checkbox"))
  expect(onCommit).toHaveBeenCalledWith({ raw, value: raw, status: "valid" })
})

test("focusing a cell whose row id has quotes and backslashes does not throw", async () => {
  const id = 'a"b\\c'
  const initialRows: GridRow[] = [{ id }]
  const columns: DataTableColumnDef<GridRow>[] = [
    {
      id: "a",
      accessorFn: () => "",
      cell: ctx => (
        <DataGridCell row={ctx.row.original} columnId="a">
          {() => <button type="button">cell</button>}
        </DataGridCell>
      ),
    },
  ]
  let grid!: UseDataGrid<GridRow>
  function Grid() {
    grid = useDataGrid<GridRow>({
      columnIds: ["a"],
      createEmptyRow: rowId => ({ id: rowId }),
      initialRows,
    })
    return (
      <DataTableRoot data={grid.rows} columns={columns} getRowId={r => r.id}>
        <DataGrid grid={grid}>
          <DataTable>
            <DataTableBody />
          </DataTable>
        </DataGrid>
      </DataTableRoot>
    )
  }
  const frames: FrameRequestCallback[] = []
  const raf = vi
    .spyOn(window, "requestAnimationFrame")
    .mockImplementation(fn => frames.push(fn))
  const found = vi.spyOn(Element.prototype, "querySelector")
  render(<Grid />)
  act(() => grid.selectCell({ rowId: id, columnId: "a" }))
  expect(() => frames.forEach(fn => fn(0))).not.toThrow()
  const at = found.mock.calls.findIndex(([s]) => s.startsWith("[data-cell="))
  expect(at).toBeGreaterThan(-1)
  expect(found.mock.results[at]!.value).not.toBeNull()
  raf.mockRestore()
  found.mockRestore()
})
