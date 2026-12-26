import { cleanup, fireEvent, screen } from "@testing-library/vue"
import { afterEach, describe, expect, it } from "vitest"
import { computed, defineComponent, nextTick } from "vue"
import { mountTemplate } from "../helpers"
import { rawOf, valid } from "./grid-helpers"
import DataTableColumnActions from "@/components/niko-table/components/DataTableColumnActions.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataGrid from "@/components/niko-table/grid/core/DataGrid.vue"
import DataGridColumns from "@/components/niko-table/grid/core/DataGridColumns.vue"
import DataGridAddColumnButton from "@/components/niko-table/grid/components/DataGridAddColumnButton.vue"
import GridColumnMenuOptions from "@/components/niko-table/grid/components/GridColumnMenuOptions.vue"
import {
  useDataGrid,
  type DataGridState,
} from "@/components/niko-table/grid/lib/use-data-grid"
import {
  useGridColumns,
  type GridColumns,
} from "@/components/niko-table/grid/lib/use-grid-columns"
import type {
  CellState,
  GridRow,
} from "@/components/niko-table/grid/types/grid-cell"

afterEach(cleanup)

const spec = (id: string, type = "text") => ({
  id,
  label: id.toUpperCase(),
  type,
})

describe("useGridColumns", () => {
  const make = (...ids: string[]) =>
    useGridColumns({ initialColumns: ids.map(id => spec(id)) })

  it("adds columns at a place, with an id and a name of their own", () => {
    const columns = make("a", "b")
    expect(columns.addColumn()).toEqual({
      id: "newcol_0",
      label: "Column 3",
      type: "text",
    })
    columns.addColumn({ id: "a", label: "Again" }, 1)
    columns.addColumn({ id: "id" }, -1)
    expect(columns.columnIds).toEqual([
      "newcol_2",
      "a",
      "newcol_1",
      "b",
      "newcol_0",
    ])
  })

  it("leaves out ids it cannot use", () => {
    expect(make("a", "id", "a", "b").columnIds).toEqual(["a", "b"])
  })

  it("moves, orders and removes, but keeps the last one", () => {
    const columns = make("a", "b", "c")
    columns.moveColumn("a", 1)
    columns.moveColumn("c", 1)
    expect(columns.columnIds).toEqual(["b", "a", "c"])
    columns.reorderColumns(["c", "b"])
    expect(columns.columnIds).toEqual(["c", "b", "a"])
    for (const id of ["a", "b", "c"]) columns.removeColumn(id)
    expect(columns.columnIds).toEqual(["c"])
  })
})

function mountColumns(initialRows: GridRow[]) {
  let grid!: DataGridState<GridRow>
  let columns!: GridColumns
  mountTemplate(
    `<DataTableRoot :data="grid.rows" :columns="tableColumns">
      <DataGrid :grid="grid">
        <DataGridColumns
          :columns="columns"
          :column-types="[{ value: 'text', label: 'Text' }, { value: 'number', label: 'Number' }]"
          :resolve-cell="resolve"
        >
          <DataGridAddColumnButton />
          <DataTable><DataTableHeader /><DataTableBody /></DataTable>
        </DataGridColumns>
      </DataGrid>
      <template #header><Header /></template>
    </DataTableRoot>`,
    () => {
      columns = useGridColumns({ initialColumns: [spec("x"), spec("y")] })
      grid = useDataGrid<GridRow>({
        columnIds: () => columns.columnIds,
        createEmptyRow: id => ({ id }),
        initialRows,
      })
      const tableColumns = computed(() =>
        columns.columns.map(({ id, label }) => ({
          id,
          accessorFn: (row: GridRow) => rawOf(row, id) ?? "",
          header: label,
          meta: { label },
        })),
      )
      const resolve = (_id: string, raw: string): CellState<string> => ({
        raw,
        value: null,
        status: "invalid",
        error: "Expected a number",
      })
      return { grid, columns, tableColumns, resolve }
    },
    {
      DataGrid,
      DataGridAddColumnButton,
      DataGridColumns,
      Header: defineComponent({
        components: {
          DataTableColumnActions,
          DataTableColumnHeader,
          GridColumnMenuOptions,
        },
        template: `<DataTableColumnHeader>
          <DataTableColumnActions><GridColumnMenuOptions /></DataTableColumnActions>
        </DataTableColumnHeader>`,
      }),
    },
  )
  return { grid, columns }
}
const statusOf = (row: GridRow, id: string) =>
  (row[id] as CellState<string> | undefined)?.status

describe("changing the type of a column", () => {
  it("checks its cells again, also in the undo steps", async () => {
    const { grid, columns } = mountColumns([
      { id: "r0", x: valid("old"), y: valid("foo") },
    ])
    grid.setCell("r0", "x", valid("edited"))
    columns.setColumnType("y", "number")
    await nextTick()
    expect(statusOf(grid.rows[0]!, "y")).toBe("invalid")
    grid.undo()
    expect(rawOf(grid.rows[0], "x")).toBe("old")
    expect(statusOf(grid.rows[0]!, "y")).toBe("invalid")
    expect(grid.canUndo).toBe(false)
    grid.redo()
    expect(rawOf(grid.rows[0], "x")).toBe("edited")
    expect(statusOf(grid.rows[0]!, "y")).toBe("invalid")
  })

  it("does so too when no row has a cell in it now", async () => {
    const { grid, columns } = mountColumns([{ id: "r0", y: valid("foo") }])
    grid.updateRows(rows => rows.map(({ id }) => ({ id })))
    columns.setColumnType("y", "number")
    await nextTick()
    expect(grid.rows[0]!.y).toBeUndefined()
    grid.undo()
    expect(statusOf(grid.rows[0]!, "y")).toBe("invalid")
  })
})

describe("the column menu", () => {
  const openMenu = async () => {
    const [trigger] = screen.getAllByRole("button", {
      name: /column actions|menu|options/i,
    })
    await fireEvent.pointerDown(trigger!, { button: 0, pointerType: "mouse" })
    await fireEvent.click(trigger!)
    await screen.findByRole("menu")
  }

  it("renames a column in a dialog", async () => {
    const { columns } = mountColumns([{ id: "r0" }])
    await openMenu()
    await fireEvent.click(screen.getByRole("menuitem", { name: "Rename" }))
    await screen.findByRole("dialog", { name: "Rename column" })
    const field = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Column name",
    })
    expect(field.value).toBe("X")
    await fireEvent.update(field, "  Price ")
    await fireEvent.submit(field.form!)
    expect(columns.columns[0]!.label).toBe("Price")
    await nextTick()
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("inserts next to the column", async () => {
    const { columns } = mountColumns([{ id: "r0" }])
    await openMenu()
    await fireEvent.click(
      screen.getByRole("menuitem", { name: "Insert column right" }),
    )
    expect(columns.columnIds).toEqual(["x", "newcol_0", "y"])
  })
})

it("adds a column and asks for its name", async () => {
  const { columns } = mountColumns([{ id: "r0" }])
  await fireEvent.click(screen.getByRole("button", { name: "Add column" }))
  expect(columns.columnIds).toHaveLength(3)
  await screen.findByRole("dialog", { name: "Rename column" })
})
