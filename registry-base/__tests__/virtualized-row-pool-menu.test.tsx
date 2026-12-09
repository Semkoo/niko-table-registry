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

  it("keeps focus and a draft in a row that live data moves", () => {
    const withInput: DataTableColumnDef<Row>[] = [
      { accessorKey: "label", header: "Label" },
      {
        id: "note",
        header: "Note",
        cell: ({ row }) => <input aria-label={`Note ${row.original.label}`} />,
      },
    ]
    const Editable = ({ data }: { data: Row[] }) => (
      <DataTableRoot data={data} columns={withInput} getRowId={r => r.id}>
        <DataTable height={400}>
          <DataTableVirtualizedHeader />
          <DataTableVirtualizedBody estimateSize={40} fixedRowHeight />
        </DataTable>
      </DataTableRoot>
    )
    const many = Array.from({ length: 500 }, (_, i) => ({
      id: `row-${i}`,
      label: `Row ${i}`,
    }))
    const view = render(<Editable data={many} />)
    const input = screen.getByLabelText<HTMLInputElement>("Note Row 3")
    act(() => input.focus())
    fireEvent.change(input, { target: { value: "draft" } })

    // Live data drops a row above: row 3 moves to index 2.
    act(() => view.rerender(<Editable data={many.slice(1)} />))

    const after = screen.getByLabelText<HTMLInputElement>("Note Row 3")
    expect(after).toBe(input)
    expect(document.activeElement).toBe(input)
    expect(after.value).toBe("draft")
  })

  it("opens no menu on a stand-in row", async () => {
    const many = Array.from({ length: 500 }, (_, i) => ({
      id: `row-${i}`,
      label: `Row ${i}`,
    }))
    const view = render(<Table data={many} />)
    const scroller = view.container.querySelector<HTMLElement>(
      '[data-slot="table-container"]',
    )!
    // A long wheel step brings rows in as stand-ins.
    act(() => {
      fireEvent.wheel(scroller, { deltaY: 8000 })
      scroller.scrollTop = 8000
      fireEvent.scroll(scroller)
    })
    const standIn = view.container.querySelector<HTMLElement>(
      "tbody tr[data-placeholder]",
    )!
    expect(standIn).not.toBeNull()
    fireEvent.contextMenu(standIn)
    await act(() => new Promise(resolve => setTimeout(resolve, 50)))
    expect(screen.queryByText(/^Act on/)).toBeNull()
  })
})
