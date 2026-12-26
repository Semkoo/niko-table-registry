import { fireEvent, render, screen, waitFor } from "@testing-library/svelte"
import userEvent from "@testing-library/user-event"
import { tick } from "svelte"
import { describe, expect, it } from "vitest"
import GridColumns from "../fixtures/GridColumns.svelte"
import { watched } from "../state.svelte"
import { rawOf, valid } from "./values"
import { useDataGrid } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
import { useGridColumns } from "#lib/components/niko-table/grid/hooks/use-grid-columns.svelte.js"
import type {
  CellState,
  GridRow,
} from "#lib/components/niko-table/grid/types/grid-cell.js"

const spec = (id: string, type = "text") => ({
  id,
  label: id.toUpperCase(),
  type,
})

describe("useGridColumns", () => {
  const make = (...ids: string[]) =>
    useGridColumns({ initialColumns: ids.map(id => spec(id)) })

  it("tells who reads them", () => {
    const columns = make("a")
    const seen = watched(() => columns.columnIds.join())
    columns.addColumn({ id: "b" })
    expect(seen()).toEqual(["a", "a,b"])
  })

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
  const columns = useGridColumns({ initialColumns: [spec("x"), spec("y")] })
  const grid = useDataGrid<GridRow>({
    columnIds: () => columns.columnIds,
    createEmptyRow: id => ({ id }),
    initialRows,
  })
  render(GridColumns, { grid, columns })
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
    await tick()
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
    await tick()
    expect(grid.rows[0]!.y).toBeUndefined()
    grid.undo()
    expect(statusOf(grid.rows[0]!, "y")).toBe("invalid")
  })
})

describe("the column menu", () => {
  const openMenu = async () => {
    const [trigger] = screen.getAllByRole("button", { name: "Column Actions" })
    await userEvent.click(trigger!)
    return screen.findByRole("menu")
  }
  const pick = async (name: string) =>
    userEvent.click(await screen.findByRole("menuitem", { name }))

  it("renames a column in a dialog", async () => {
    const { columns } = mountColumns([{ id: "r0" }])
    await openMenu()
    await pick("Rename")
    await screen.findByRole("dialog", { name: "Rename column" })
    const field = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Column name",
    })
    expect(field.value).toBe("X")
    await waitFor(() => expect(document.activeElement).toBe(field))
    await fireEvent.input(field, { target: { value: "  Price " } })
    await fireEvent.submit(field.form!)
    expect(columns.columns[0]!.label).toBe("Price")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(document.querySelector("th")!.textContent).toContain("Price")
  })

  it("inserts next to the column", async () => {
    const { columns } = mountColumns([{ id: "r0" }])
    await openMenu()
    await pick("Insert column right")
    expect(columns.columnIds).toEqual(["x", "newcol_0", "y"])
  })

  it("shows the type the column has now, and changes it", async () => {
    const { columns } = mountColumns([{ id: "r0", x: valid("old") }])
    const types = async () => {
      await openMenu()
      await pick("Column type")
      const items = await screen.findAllByRole("menuitemradio")
      return items.map(item => item.getAttribute("aria-checked"))
    }
    expect(await types()).toEqual(["true", "false"])
    await userEvent.keyboard("{Escape}{Escape}")
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull())
    columns.setColumnType("x", "number")
    await tick()
    expect(await types()).toEqual(["false", "true"])
  })
})

it("adds a column and asks for its name", async () => {
  const { columns } = mountColumns([{ id: "r0" }])
  await userEvent.click(screen.getByRole("button", { name: "Add column" }))
  expect(columns.columnIds).toHaveLength(3)
  await screen.findByRole("dialog", { name: "Rename column" })
  expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("Column 3")
})
