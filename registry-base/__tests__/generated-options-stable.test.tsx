import { act, render } from "@testing-library/react"
import { expect, test } from "vitest"

import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import {
  SYSTEM_COLUMN_IDS,
  FILTER_VARIANTS,
} from "@/components/niko-table/lib/constants"
import type { DataTableColumnDef } from "@/components/niko-table/types"

interface Row {
  id: string
  status: string
}

const data: Row[] = Array.from({ length: 20 }, (_, i) => ({
  id: `r${i}`,
  status: i % 3 ? "open" : "done",
}))

const columns: DataTableColumnDef<Row>[] = [
  { id: SYSTEM_COLUMN_IDS.SELECT, size: 40 },
  {
    accessorKey: "status",
    header: "Status",
    meta: { label: "Status", variant: FILTER_VARIANTS.SELECT },
  },
]

/**
 * Faceted options walk every row, so they must be rebuilt only when what they
 * read changes (data, column defs, filters), never on row selection, column
 * sizing or pinning: `table` gets a new identity on each of those, and keying
 * the memo on it cost ~400ms per change at 500k rows.
 */
test("faceted options survive row selection, sizing and pinning", () => {
  const seen: ReturnType<typeof useDataTable<Row>>[] = []
  function Probe() {
    seen.push(useDataTable<Row>())
    return null
  }
  function Table({ rows }: { rows: Row[] }) {
    return (
      <DataTableRoot data={rows} columns={columns} getRowId={r => r.id}>
        <Probe />
      </DataTableRoot>
    )
  }

  const { rerender } = render(<Table rows={data} />)
  const latest = () => seen[seen.length - 1]!
  const initial = latest().generatedOptionsMap
  expect(initial.status?.map(o => [o.value, o.count])).toEqual([
    ["done", 7],
    ["open", 13],
  ])

  const tableBefore = latest().table
  act(() => latest().table.getRow("r1").toggleSelected(true))
  act(() => latest().table.setColumnSizing({ status: 300 }))
  act(() => latest().table.getColumn("status")!.pin("start"))
  // The table did change (so a memo keyed on it would have re-run)…
  expect(latest().table).not.toBe(tableBefore)
  // …but the options were not rebuilt.
  expect(latest().generatedOptionsMap).toBe(initial)

  // A real filter change still rebuilds them.
  act(() => latest().table.setGlobalFilter("open"))
  expect(latest().generatedOptionsMap).not.toBe(initial)

  // And so does new data.
  const afterFilter = latest().generatedOptionsMap
  rerender(<Table rows={data.slice(0, 3)} />)
  expect(latest().generatedOptionsMap).not.toBe(afterFilter)
})
