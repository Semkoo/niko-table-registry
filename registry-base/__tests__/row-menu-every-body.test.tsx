/** The nested right-click menu opens in all six bodies and keeps rows memoized. */
import { fireEvent, render, screen } from "@testing-library/react"
import * as React from "react"
import { describe, expect, it, vi } from "vitest"

import { DataTableColumnDndProvider } from "@/components/niko-table/components/data-table-column-dnd"
import { DataTableRowContextMenuSlot } from "@/components/niko-table/components/data-table-row-context-menu-slot"
import { DataTableRowDndProvider } from "@/components/niko-table/components/data-table-row-dnd"
import {
  RowMenuItem,
  useDataTableRow,
} from "@/components/niko-table/components/data-table-row-menu"
import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableDndColumnBody } from "@/components/niko-table/core/data-table-column-dnd-structure"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTableDndBody } from "@/components/niko-table/core/data-table-row-dnd-structure"
import { DataTableBody } from "@/components/niko-table/core/data-table-structure"
import { DataTableVirtualizedDndColumnBody } from "@/components/niko-table/core/data-table-virtualized-column-dnd-structure"
import { DataTableVirtualizedDndBody } from "@/components/niko-table/core/data-table-virtualized-row-dnd-structure"
import { DataTableVirtualizedBody } from "@/components/niko-table/core/data-table-virtualized-structure"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; name: string }

const data: Row[] = [
  { id: "1", name: "Ada" },
  { id: "2", name: "Bob" },
]
const cell = vi.fn(({ row }: { row: { original: Row } }) => row.original.name)
const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name", cell },
]
const columnOrder = ["name"]
const noop = () => {}

const BODIES = {
  DataTableBody,
  DataTableVirtualizedBody,
  DataTableDndBody,
  DataTableDndColumnBody,
  DataTableVirtualizedDndBody,
  DataTableVirtualizedDndColumnBody,
}

function RowMenu({ action }: { action: string }) {
  const row = useDataTableRow<Row>()
  return (
    <RowMenuItem>
      {action} {row.name}
    </RowMenuItem>
  )
}

function Harness({
  Body,
  action,
}: {
  Body: React.ComponentType<{ children?: React.ReactNode }>
  action: string
}) {
  return (
    <DataTableRoot data={data} columns={columns} getRowId={row => row.id}>
      <DataTableRowDndProvider data={data} onReorder={noop}>
        <DataTableColumnDndProvider
          columnOrder={columnOrder}
          onColumnOrderChange={noop}
        >
          <DataTable height={600}>
            <Body>
              <DataTableRowContextMenuSlot<Row>
                enabledFor={row => row.name !== "Bob"}
              >
                <RowMenu action={action} />
              </DataTableRowContextMenuSlot>
            </Body>
          </DataTable>
        </DataTableColumnDndProvider>
      </DataTableRowDndProvider>
    </DataTableRoot>
  )
}

const rowOf = (name: string) => screen.getByText(name).closest("tr")!

describe.each(Object.entries(BODIES))("%s", (_name, body) => {
  const Body = body as React.ComponentType<{ children?: React.ReactNode }>

  it("opens the latest menu for the row, and none where enabledFor is false", async () => {
    const { rerender } = render(<Harness Body={Body} action="Edit" />)

    fireEvent.contextMenu(rowOf("Bob"))
    expect(screen.queryByText("Edit Bob")).toBeNull()

    cell.mockClear()
    rerender(<Harness Body={Body} action="Rename" />)
    // The menu changed, the rows did not: no cell renders again.
    expect(cell).not.toHaveBeenCalled()

    const row = rowOf("Ada")
    expect(row.parentElement!.tagName).toBe("TBODY")
    fireEvent.contextMenu(row)
    expect(await screen.findByText("Rename Ada")).not.toBeNull()
  })
})
