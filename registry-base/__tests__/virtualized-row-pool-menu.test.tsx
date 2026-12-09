import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import {
  DataTableVirtualizedBody,
  DataTableVirtualizedHeader,
} from "@/components/niko-table/core/data-table-virtualized-structure"
import {
  RowMenuItem,
  useDataTableRow,
} from "@/components/niko-table/components/data-table-row-menu"
import { DataTableRowContextMenuSlot } from "@/components/niko-table/components/data-table-row-context-menu-slot"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; label: string }

const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "label", header: "Label" },
]
const all: Row[] = Array.from({ length: 50 }, (_, i) => ({
  id: `row-${i}`,
  label: `Row ${i}`,
}))

const restore: Array<() => void> = []
beforeAll(() => {
  for (const prop of ["offsetHeight", "offsetWidth"] as const) {
    const original = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      prop,
    )
    Object.defineProperty(HTMLElement.prototype, prop, {
      configurable: true,
      get(this: HTMLElement) {
        return this.dataset.slot === "table-container" ? 400 : 0
      },
    })
    restore.push(() => {
      if (original) Object.defineProperty(HTMLElement.prototype, prop, original)
    })
  }
})
afterAll(() => restore.forEach(fn => fn()))

function ActOn() {
  const row = useDataTableRow<Row>()
  return <RowMenuItem>Act on {row.label}</RowMenuItem>
}

function Table({ data }: { data: Row[] }) {
  return (
    <DataTableRoot data={data} columns={columns} getRowId={r => r.id}>
      <DataTable height={400}>
        <DataTableVirtualizedHeader />
        <DataTableVirtualizedBody estimateSize={40} fixedRowHeight>
          <DataTableRowContextMenuSlot>
            <ActOn />
          </DataTableRowContextMenuSlot>
        </DataTableVirtualizedBody>
      </DataTable>
    </DataTableRoot>
  )
}

describe("DataTableVirtualizedBody row slots and the row context menu", () => {
  it("keeps an open context menu on its row when rows above it go away", async () => {
    const view = render(<Table data={all} />)
    fireEvent.contextMenu(screen.getByText("Row 3").closest("tr")!)
    expect(await screen.findByText("Act on Row 3")).not.toBeNull()

    // Live data drops a row above: row 3 moves to index 2.
    act(() => view.rerender(<Table data={all.filter(r => r.id !== "row-0")} />))

    // The menu may close, but it must never act on another row.
    expect(screen.queryByText("Act on Row 4")).toBeNull()
  })
})
