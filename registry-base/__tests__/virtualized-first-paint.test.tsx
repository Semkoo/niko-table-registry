import * as React from "react"
import { renderToString } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTableColumnResize } from "@/components/niko-table/components/data-table-column-resize"
import {
  DataTableVirtualizedBody,
  DataTableVirtualizedFlexHeader,
  DataTableVirtualizedHeader,
} from "@/components/niko-table/core/data-table-virtualized-structure"
import { DataTableVirtualizedDndBody } from "@/components/niko-table/core/data-table-virtualized-row-dnd-structure"
import {
  DataTableVirtualizedDndColumnBody,
  DataTableVirtualizedDndHeader,
} from "@/components/niko-table/core/data-table-virtualized-column-dnd-structure"
import { DataTableRowDndProvider } from "@/components/niko-table/components/data-table-row-dnd"
import { DataTableColumnDndProvider } from "@/components/niko-table/components/data-table-column-dnd"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; label: string }

const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "label", header: "Label" },
]
const rows: Row[] = Array.from({ length: 1000 }, (_, i) => ({
  id: `row-${i}`,
  label: `Row ${i}`,
}))

// The server has no scroll box to measure: the first paint must still hold
// rows, or the table paints empty and jumps taller when they arrive.
function rowCount(html: string) {
  return html.match(/data-row-id="/g)?.length ?? 0
}

describe("virtualized bodies on the server", () => {
  it("DataTableVirtualizedBody renders the first rows", () => {
    const html = renderToString(
      <DataTableRoot data={rows} columns={columns}>
        <DataTable height={400}>
          <DataTableVirtualizedHeader />
          <DataTableVirtualizedBody estimateSize={40} overscan={10} />
        </DataTable>
      </DataTableRoot>,
    )
    expect(html).toContain("Row 0")
    expect(rowCount(html)).toBe(11) // row 0 + overscan, not all 1,000
  })

  it("DataTableVirtualizedDndBody renders the first rows", () => {
    function Table() {
      const [data, setData] = React.useState(rows)
      return (
        <DataTableRoot data={data} columns={columns}>
          <DataTableRowDndProvider data={data} onReorder={setData}>
            <DataTable height={400}>
              <DataTableVirtualizedFlexHeader />
              <DataTableVirtualizedDndBody estimateSize={40} overscan={10} />
            </DataTable>
          </DataTableRowDndProvider>
        </DataTableRoot>
      )
    }
    const html = renderToString(<Table />)
    expect(html).toContain("Row 0")
    expect(rowCount(html)).toBe(11)
  })

  it("DataTableVirtualizedDndColumnBody renders the first rows", () => {
    function Table() {
      const [columnOrder, setColumnOrder] = React.useState(["label"])
      return (
        <DataTableRoot
          data={rows}
          columns={columns}
          state={{ columnOrder }}
          onColumnOrderChange={setColumnOrder}
        >
          <DataTableColumnDndProvider
            columnOrder={columnOrder}
            onColumnOrderChange={setColumnOrder}
          >
            <DataTable height={400}>
              <DataTableVirtualizedDndHeader />
              <DataTableVirtualizedDndColumnBody
                estimateSize={40}
                overscan={10}
              />
            </DataTable>
          </DataTableColumnDndProvider>
        </DataTableRoot>
      )
    }
    const html = renderToString(<Table />)
    expect(html).toContain("Row 0")
    expect(rowCount(html)).toBe(11)
  })
})

describe("column resizing on the server", () => {
  // The fixed layout used to be set in a layout effect, so the server HTML
  // painted with `table-layout: auto` and the columns jumped once hydrated.
  it("renders the settled table layout", () => {
    const sized: DataTableColumnDef<Row>[] = [
      { id: "a", accessorKey: "label", header: "A", size: 140 },
      { id: "b", accessorKey: "label", header: "B", size: 200 },
    ]
    const html = renderToString(
      <DataTableRoot data={rows} columns={sized}>
        <DataTableColumnResize />
        <DataTable height={400}>
          <DataTableVirtualizedHeader />
          <DataTableVirtualizedBody estimateSize={40} overscan={10} />
        </DataTable>
      </DataTableRoot>,
    )
    const table = html.match(/<table[^>]*>/)?.[0] ?? ""
    // One column flexes to fill: full width, never narrower than the sizes.
    expect(table).toContain("table-layout:fixed;width:100%;min-width:340px")
  })
})
