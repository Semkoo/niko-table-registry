import * as React from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import {
  DataTableVirtualizedBody,
  DataTableVirtualizedHeader,
} from "@/components/niko-table/core/data-table-virtualized-structure"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; label: string }

const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "label", header: "Label" },
]

function makeRows(start: number, count: number): Row[] {
  return Array.from({ length: count }, (_, i) => {
    const n = start + i
    return { id: `row-${n}`, label: `Row ${n}` }
  })
}

function Harness({ onNearEnd }: { onNearEnd: () => void }) {
  const [rows, setRows] = React.useState<Row[]>(() => makeRows(0, 10))
  return (
    <>
      <button
        onClick={() => setRows(prev => [...prev, ...makeRows(prev.length, 2)])}
      >
        append
      </button>
      <DataTableRoot data={rows} columns={columns}>
        <DataTable height={600}>
          <DataTableVirtualizedHeader />
          <DataTableVirtualizedBody
            estimateSize={40}
            fixedRowHeight
            prefetchThreshold={5}
            onNearEnd={onNearEnd}
          />
        </DataTable>
      </DataTableRoot>
    </>
  )
}

describe("DataTableVirtualizedBody onNearEnd", () => {
  it("fires again when rows are appended while still near the end", async () => {
    const onNearEnd = vi.fn()
    render(<Harness onNearEnd={onNearEnd} />)

    await waitFor(() => {
      expect(onNearEnd).toHaveBeenCalledTimes(1)
    })

    fireEvent.click(screen.getByRole("button", { name: "append" }))

    await waitFor(() => {
      expect(onNearEnd).toHaveBeenCalledTimes(2)
    })
  })
})
