/**
 * A group header (a column with child columns) cannot be dragged: only leaf
 * columns are in the sortable order. It must not look or act draggable (no
 * button role, no tab stop, no grab cursor). Leaf headers and the placeholder
 * cells above ungrouped leaves stay draggable.
 */
import { render } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { DataTableColumnDndProvider } from "@/components/niko-table/components/data-table-column-dnd"
import { DataTable } from "@/components/niko-table/core/data-table"
import {
  DataTableDndColumnBody,
  DataTableDndHeader,
} from "@/components/niko-table/core/data-table-column-dnd-structure"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; first: string; last: string; city: string }

const columns: DataTableColumnDef<Row>[] = [
  {
    id: "person",
    header: "Person",
    columns: [
      { id: "first", accessorKey: "first", header: "First" },
      { id: "last", accessorKey: "last", header: "Last" },
    ],
  },
  { id: "city", accessorKey: "city", header: "City" },
]
const columnOrder = ["first", "last", "city"]

function renderTable() {
  return render(
    <DataTableRoot
      data={[{ id: "1", first: "Ada", last: "L", city: "London" }]}
      columns={columns}
      state={{ columnOrder }}
    >
      <DataTableColumnDndProvider
        columnOrder={columnOrder}
        onColumnOrderChange={() => {}}
      >
        <DataTable>
          <DataTableDndHeader />
          <DataTableDndColumnBody />
        </DataTable>
      </DataTableColumnDndProvider>
    </DataTableRoot>,
  )
}

const ths = (container: HTMLElement) =>
  Array.from(container.querySelectorAll("thead th")) as HTMLElement[]

describe("TableDraggableHeader in grouped headers", () => {
  it("does not make a group header draggable", () => {
    const { container } = renderTable()
    const group = ths(container).find(th => th.textContent === "Person")!
    expect(group.getAttribute("role")).toBeNull()
    expect(group.hasAttribute("tabindex")).toBe(false)
    expect(group.getAttribute("aria-roledescription")).toBeNull()
    expect(group.style.cursor).not.toBe("grab")
  })

  it("keeps leaf headers and placeholder cells draggable", () => {
    const { container } = renderTable()
    const all = ths(container)
    const first = all.find(th => th.textContent === "First")!
    expect(first.getAttribute("role")).toBe("button")
    expect(first.style.cursor).toBe("grab")
    // Top row: "Person" group and the empty placeholder above "City".
    const placeholder = all.find(
      th => th.textContent === "" && th.parentElement === all[0]!.parentElement,
    )!
    expect(placeholder.getAttribute("role")).toBe("button")
    expect(placeholder.getAttribute("tabindex")).toBe("0")
  })
})
