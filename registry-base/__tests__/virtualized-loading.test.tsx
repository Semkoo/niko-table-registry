/**
 * While `isLoading`, a virtualized body hides its rows and spacers like
 * `DataTableBody` does, so the skeleton is the first thing in view (#396).
 */
import * as React from "react"
import { renderToString } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import {
  DataTableVirtualizedBody,
  DataTableVirtualizedFlexHeader,
  DataTableVirtualizedHeader,
  DataTableVirtualizedSkeleton,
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

function expectSkeletonOnly(html: string) {
  expect(html.match(/data-row-id="/g) ?? []).toHaveLength(0)
  expect(html).toContain('data-slot="skeleton"')
  // No spacer row: every body row height is a skeleton row's (34px).
  const body = html.slice(html.indexOf("<tbody"))
  const heights = Array.from(body.matchAll(/height:(\d+)px/g), m =>
    Number(m[1]),
  )
  expect(heights.filter(h => h > 34)).toEqual([])
}

describe("virtualized bodies while loading", () => {
  it("DataTableVirtualizedBody shows the skeleton, not the old rows", () => {
    expectSkeletonOnly(
      renderToString(
        <DataTableRoot data={rows} columns={columns} isLoading>
          <DataTable height={400}>
            <DataTableVirtualizedHeader />
            <DataTableVirtualizedBody estimateSize={40} overscan={10}>
              <DataTableVirtualizedSkeleton />
            </DataTableVirtualizedBody>
          </DataTable>
        </DataTableRoot>,
      ),
    )
  })

  it("DataTableVirtualizedDndBody shows the skeleton, not the old rows", () => {
    function Table() {
      const [data, setData] = React.useState(rows)
      return (
        <DataTableRoot data={data} columns={columns} isLoading>
          <DataTableRowDndProvider data={data} onReorder={setData}>
            <DataTable height={400}>
              <DataTableVirtualizedFlexHeader />
              <DataTableVirtualizedDndBody estimateSize={40} overscan={10}>
                <DataTableVirtualizedSkeleton />
              </DataTableVirtualizedDndBody>
            </DataTable>
          </DataTableRowDndProvider>
        </DataTableRoot>
      )
    }
    expectSkeletonOnly(renderToString(<Table />))
  })

  it("DataTableVirtualizedDndColumnBody shows the skeleton, not the old rows", () => {
    function Table() {
      const [columnOrder, setColumnOrder] = React.useState(["label"])
      return (
        <DataTableRoot
          data={rows}
          columns={columns}
          isLoading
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
              >
                <DataTableVirtualizedSkeleton />
              </DataTableVirtualizedDndColumnBody>
            </DataTable>
          </DataTableColumnDndProvider>
        </DataTableRoot>
      )
    }
    expectSkeletonOnly(renderToString(<Table />))
  })
})
