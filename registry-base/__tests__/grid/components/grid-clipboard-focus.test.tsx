/**
 * The clipboard listeners are on the page, so they must tell the grid's own
 * cells from a text field nested in the grid, such as a toolbar search box:
 * cutting or pasting there used to change the selected cells.
 */
import { fireEvent, render } from "@testing-library/react"
import { expect, test } from "vitest"

import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTableBody } from "@/components/niko-table/core/data-table-structure"
import type { DataTableColumnDef } from "@/components/niko-table/types"
import type { CellEditorProps } from "@/components/niko-table/grid/cells/cell-props"
import { DataGridClipboard } from "@/components/niko-table/grid/components/grid-clipboard"
import { DataGrid } from "@/components/niko-table/grid/core/data-grid"
import { DataGridCell } from "@/components/niko-table/grid/core/data-grid-context"
import { useDataGrid } from "@/components/niko-table/grid/hooks/use-data-grid"
import type { GridRow } from "@/components/niko-table/grid/types/grid-cell"

const toCell = (_columnId: string, raw: string) => ({
  raw,
  value: raw,
  status: "valid" as const,
})
const initialRows: GridRow[] = ["one", "two"].map((name, i) => ({
  id: `r${i}`,
  name: toCell("name", name),
}))
const COLUMN_IDS = ["name"]
const columns: DataTableColumnDef<GridRow>[] = [
  {
    id: "name",
    header: "Name",
    cell: ({ row }) => (
      <DataGridCell row={row.original} columnId="name">
        {({ cell }: CellEditorProps) => (
          <>
            <span data-testid={row.original.id}>{cell.raw}</span>
            {/* As React Aria's checkbox: the focus is on a real input. */}
            <input type="checkbox" aria-label={`Tick ${row.original.id}`} />
            <input aria-label={`Field ${row.original.id}`} />
          </>
        )}
      </DataGridCell>
    ),
  },
]

function Grid() {
  const grid = useDataGrid<GridRow>({
    columnIds: COLUMN_IDS,
    createEmptyRow: id => ({ id }),
    initialRows,
  })
  return (
    <DataTableRoot data={grid.rows} columns={columns} getRowId={r => r.id}>
      <DataGrid grid={grid}>
        <DataGridClipboard resolveCell={toCell} />
        <input aria-label="Search" />
        <input type="checkbox" aria-label="Select all" />
        <textarea aria-label="Note" />
        <div aria-label="Rich" contentEditable suppressContentEditableWarning />
        <button type="button">Undo</button>
        <DataTable>
          <DataTableBody />
        </DataTable>
      </DataGrid>
    </DataTableRoot>
  )
}

/** Selects the first cell, then moves the focus to `label`. */
function setup(label: string) {
  const view = render(<Grid />)
  const cell = view.container.querySelector('[data-cell="r0:name"]')!
  fireEvent.mouseDown(cell, { button: 0 })
  fireEvent.mouseUp(window)
  const target = view.queryByLabelText(label) ?? view.getByText(label)
  target.focus()
  if (document.activeElement !== target) {
    target.tabIndex = 0 // jsdom does not focus contenteditable by itself.
    target.focus()
  }
  expect(document.activeElement).toBe(target)

  const written: string[] = []
  const clipboardData = {
    getData: () => "pasted",
    setData: (_type: string, text: string) => written.push(text),
  }
  return {
    /** Whether the browser does what it does in any text field. */
    send: (type: "copy" | "cut" | "paste") =>
      fireEvent[type](target, { clipboardData }),
    text: () => view.getByTestId("r0").textContent,
    written,
  }
}

test.each(["Search", "Note", "Rich", "Field r0"])(
  "text field %s keeps its own clipboard",
  label => {
    const { send, text, written } = setup(label)
    expect(send("copy")).toBe(true)
    expect(send("cut")).toBe(true)
    expect(text()).toBe("one")
    expect(send("paste")).toBe(true)
    expect(text()).toBe("one")
    expect(written).toEqual([])
  },
)

test.each(["Undo", "Tick r0", "Select all"])(
  "the cells still take the clipboard with the focus on %s",
  label => {
    const { send, text, written } = setup(label)
    expect(send("copy")).toBe(false)
    expect(send("paste")).toBe(false)
    expect(text()).toBe("pasted")
    expect(send("cut")).toBe(false)
    expect(text()).toBe("")
    expect(written).toEqual(["one\n", "pasted\n"])
  },
)
