import { act, render } from "@testing-library/react"
import { expect, test } from "vitest"

import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { FILTER_VARIANTS } from "@/components/niko-table/lib/constants"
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
  {
    accessorKey: "status",
    header: "Status",
    meta: { label: "Status", variant: FILTER_VARIANTS.SELECT },
  },
]

const countsOf = (ctx: ReturnType<typeof useDataTable<Row>>) =>
  ctx.generatedOptionsMap.status?.map(o => [o.value, o.count])

/**
 * Recounting faceted options walks every row (~300ms at 500k rows), so a data
 * edit (a grid save or fill) must paint first and recount in a deferred
 * render. The counts must still end up exact.
 */
test("a data edit renders before the option counts, which then catch up", () => {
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
  expect(countsOf(seen.at(-1)!)).toEqual([
    ["done", 7],
    ["open", 13],
  ])

  // Edit: every "open" row becomes "done".
  const edited = data.map(r => ({ ...r, status: "done" }))
  const from = seen.length
  rerender(<Table rows={edited} />)
  const after = seen.slice(from)

  // First render with the new rows still shows the old counts (deferred)…
  const first = after.find(
    c => c.table.getCoreRowModel().rows[1]?.original === edited[1],
  )!
  expect(countsOf(first)).toEqual([
    ["done", 7],
    ["open", 13],
  ])
  // …and the settled render has the exact new counts.
  expect(countsOf(seen.at(-1)!)).toEqual([["done", 20]])
})

test("a search renders its rows before the option counts, which then catch up", () => {
  const seen: ReturnType<typeof useDataTable<Row>>[] = []
  function Probe() {
    seen.push(useDataTable<Row>())
    return null
  }
  render(
    <DataTableRoot
      data={data}
      columns={columns}
      getRowId={r => r.id}
      config={{ enableFilters: true, manualFiltering: false }}
    >
      <Probe />
    </DataTableRoot>,
  )
  const from = seen.length
  act(() => seen.at(-1)!.table.setGlobalFilter("done"))
  const after = seen.slice(from)

  // The first render with the search active still shows the old counts…
  const first = after.find(c => c.table.state.globalFilter === "done")!
  expect(countsOf(first)).toEqual([
    ["done", 7],
    ["open", 13],
  ])
  // …and the settled render counts only the matching rows.
  expect(countsOf(seen.at(-1)!)).toEqual([["done", 7]])
})
