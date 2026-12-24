/**
 * Rows are memoized, and an edit makes only the edited row again
 * (`lib/row-models.ts`). A cell may still read another row, such as the one
 * above it, so new data has to redraw every row, in all six bodies.
 */
import { render, screen } from "@testing-library/react"
import * as React from "react"
import { describe, expect, it } from "vitest"

import { DataTableColumnDndProvider } from "@/components/niko-table/components/data-table-column-dnd"
import { DataTableRowDndProvider } from "@/components/niko-table/components/data-table-row-dnd"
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

const columns: DataTableColumnDef<Row>[] = [
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row, table }) => {
      const above = table.getRowModel().rows[row.index - 1]?.original
      return `${row.original.name} below ${above?.name ?? "nobody"}`
    },
  },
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

function Harness({ Body, data }: { Body: React.ComponentType; data: Row[] }) {
  return (
    <DataTableRoot data={data} columns={columns} getRowId={row => row.id}>
      <DataTableRowDndProvider data={data} onReorder={noop}>
        <DataTableColumnDndProvider
          columnOrder={columnOrder}
          onColumnOrderChange={noop}
        >
          <DataTable height={600}>
            <Body />
          </DataTable>
        </DataTableColumnDndProvider>
      </DataTableRowDndProvider>
    </DataTableRoot>
  )
}

const ada = { id: "1", name: "Ada" }
const bob = { id: "2", name: "Bob" }

describe.each(Object.entries(BODIES))("%s", (_name, body) => {
  const Body = body as React.ComponentType

  it("redraws a row whose cell reads the edited one", async () => {
    const { rerender } = render(<Harness Body={Body} data={[ada, bob]} />)
    expect(await screen.findByText("Bob below Ada")).not.toBeNull()

    rerender(<Harness Body={Body} data={[{ ...ada, name: "Eve" }, bob]} />)
    expect(await screen.findByText("Bob below Eve")).not.toBeNull()
  })
})
