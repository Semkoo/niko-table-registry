import * as React from "react"
import { render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { DataTableColumnDndProvider } from "@/components/niko-table/components/data-table-column-dnd"
import { DataTableRowDndProvider } from "@/components/niko-table/components/data-table-row-dnd"
import { DataTable } from "@/components/niko-table/core/data-table"
import {
  DataTableDndColumnBody,
  DataTableDndHeader,
} from "@/components/niko-table/core/data-table-column-dnd-structure"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTableDndBody } from "@/components/niko-table/core/data-table-row-dnd-structure"
import { DataTableHeader } from "@/components/niko-table/core/data-table-structure"
import {
  DataTableVirtualizedDndColumnBody,
  DataTableVirtualizedDndHeader,
} from "@/components/niko-table/core/data-table-virtualized-column-dnd-structure"
import { DataTableVirtualizedHeader } from "@/components/niko-table/core/data-table-virtualized-structure"
import { DataTableVirtualizedDndBody } from "@/components/niko-table/core/data-table-virtualized-row-dnd-structure"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; name: string }
const data: Row[] = [{ id: "1", name: "Alpha" }]
const noop = () => {}

function makeColumns(canDelete: boolean): DataTableColumnDef<Row>[] {
  return [
    { accessorKey: "name", id: "name", header: "Name" },
    {
      accessorKey: "id",
      id: "actions",
      header: "Actions",
      cell: () => (canDelete ? "Delete item" : "Edit item"),
    },
  ]
}

function expectActionCell(text: string) {
  return waitFor(() => {
    expect(screen.queryByText(text)).not.toBeNull()
  })
}

function expectActionCellMissing(text: string) {
  return waitFor(() => {
    expect(screen.queryByText(text)).toBeNull()
  })
}

function RowDndTable({
  canDelete,
  virtualized,
}: {
  canDelete: boolean
  virtualized?: boolean
}) {
  const columns = React.useMemo(() => makeColumns(canDelete), [canDelete])

  return (
    <DataTableRoot data={data} columns={columns} getRowId={row => row.id}>
      <DataTableRowDndProvider data={data} onReorder={noop}>
        <DataTable height={virtualized ? 240 : undefined}>
          {virtualized ? <DataTableVirtualizedHeader /> : <DataTableHeader />}
          {virtualized ? (
            <DataTableVirtualizedDndBody estimateSize={34} overscan={2} />
          ) : (
            <DataTableDndBody />
          )}
        </DataTable>
      </DataTableRowDndProvider>
    </DataTableRoot>
  )
}

function ColumnDndTable({
  canDelete,
  virtualized,
}: {
  canDelete: boolean
  virtualized?: boolean
}) {
  const columns = React.useMemo(() => makeColumns(canDelete), [canDelete])
  const columnOrder = ["name", "actions"]

  return (
    <DataTableRoot
      data={data}
      columns={columns}
      getRowId={row => row.id}
      state={{ columnOrder }}
      onColumnOrderChange={() => {}}
    >
      <DataTableColumnDndProvider
        columnOrder={columnOrder}
        onColumnOrderChange={() => {}}
      >
        <DataTable height={virtualized ? 240 : undefined}>
          {virtualized ? (
            <DataTableVirtualizedDndHeader />
          ) : (
            <DataTableDndHeader />
          )}
          {virtualized ? (
            <DataTableVirtualizedDndColumnBody estimateSize={34} overscan={2} />
          ) : (
            <DataTableDndColumnBody />
          )}
        </DataTable>
      </DataTableColumnDndProvider>
    </DataTableRoot>
  )
}

describe("DnD bodies re-render rows when same-id columns are rebuilt", () => {
  it("updates row cells in DataTableDndBody", async () => {
    const { rerender } = render(<RowDndTable canDelete={false} />)
    await expectActionCell("Edit item")

    rerender(<RowDndTable canDelete />)
    await expectActionCell("Delete item")
    await expectActionCellMissing("Edit item")
  })

  it("updates row cells in DataTableDndColumnBody", async () => {
    const { rerender } = render(<ColumnDndTable canDelete={false} />)
    await expectActionCell("Edit item")

    rerender(<ColumnDndTable canDelete />)
    await expectActionCell("Delete item")
    await expectActionCellMissing("Edit item")
  })

  it("updates row cells in DataTableVirtualizedDndBody", async () => {
    const { rerender } = render(<RowDndTable canDelete={false} virtualized />)
    await expectActionCell("Edit item")

    rerender(<RowDndTable canDelete virtualized />)
    await expectActionCell("Delete item")
    await expectActionCellMissing("Edit item")
  })

  it("updates row cells in DataTableVirtualizedDndColumnBody", async () => {
    const { rerender } = render(
      <ColumnDndTable canDelete={false} virtualized />,
    )
    await expectActionCell("Edit item")

    rerender(<ColumnDndTable canDelete virtualized />)
    await expectActionCell("Delete item")
    await expectActionCellMissing("Edit item")
  })
})
