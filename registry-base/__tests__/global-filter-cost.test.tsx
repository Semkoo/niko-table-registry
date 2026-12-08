import { act, render } from "@testing-library/react"
import { afterEach, expect, test, vi } from "vitest"

import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { FILTER_VARIANTS } from "@/components/niko-table/lib/constants"
import type { DataTableColumnDef } from "@/components/niko-table/types"

interface Row {
  id: string
  a: string
  b: string
  c: string
  d: string
  status: string
}

const ROWS = 200
const COLS = ["a", "b", "c", "d"] as const
const data: Row[] = Array.from({ length: ROWS }, (_, i) => ({
  id: `r${i}`,
  a: `Alpha ${i}`,
  b: `Bravo ${i % 7}`,
  c: i % 5 === 0 ? "Kai" : "Mia",
  d: `x${i}@Example.com`,
  status: i % 3 ? "open" : "done",
}))
const columns: DataTableColumnDef<Row>[] = [
  ...COLS.map(id => ({ accessorKey: id, header: id })),
  {
    accessorKey: "status",
    header: "Status",
    meta: { label: "Status", variant: FILTER_VARIANTS.SELECT },
  },
]

afterEach(() => vi.restoreAllMocks())

function setup() {
  let ctx: ReturnType<typeof useDataTable<Row>> | undefined
  function Grab() {
    ctx = useDataTable<Row>()
    return null
  }
  render(
    <DataTableRoot
      data={data}
      columns={columns}
      getRowId={r => r.id}
      // No filter components render here: without this, feature detection
      // turns on manualFiltering and nothing is filtered at all.
      config={{ enableFilters: true, manualFiltering: false }}
    >
      <Grab />
    </DataTableRoot>,
  )
  return () => ctx!
}

const expected = (q: string) =>
  data.filter(r =>
    [...COLS, "status" as const].some(k =>
      r[k].toLowerCase().includes(q.trim().toLowerCase()),
    ),
  )

test("global search matches any cell, case-insensitively, as before", () => {
  const ctx = setup()
  for (const q of [
    "kai",
    "BRAVO 3",
    "example.com",
    "1",
    "zzz",
    "x1@",
    " done ",
  ]) {
    act(() => ctx().table.setGlobalFilter(q))
    const got = ctx()
      .table.getFilteredRowModel()
      .rows.map(r => r.id)
    expect(got, q).toEqual(expected(q).map(r => r.id))
    // Faceted counts under the search walk the same filter (filter-rows.ts).
    const counts = Object.fromEntries(
      (ctx().generatedOptionsMap.status ?? []).map(o => [o.value, o.count]),
    )
    const want: Record<string, number> = {}
    for (const r of expected(q)) want[r.status] = (want[r.status] ?? 0) + 1
    expect(counts, q).toEqual(want)
  }
})

/**
 * TanStack calls the global filter once per column of a row; ours checks the
 * whole row each time, so a row matching nothing cost columns x cells checks
 * (10s per keystroke at 500k rows). It must cost about one check per cell.
 */
test("a search checks each cell about once, not once per column", () => {
  const ctx = setup()
  const lower = vi.spyOn(String.prototype, "toLowerCase")
  act(() => ctx().table.setGlobalFilter("zzz"))
  expect(ctx().table.getFilteredRowModel().rows).toHaveLength(0)
  const cells = ROWS * columns.length
  // TanStack's filtered model plus one pass for the Status facet counts.
  expect(lower.mock.calls.length).toBeLessThan(cells * 3)
})

/**
 * `row.getAllCells()` builds a cell object per column and caches it on the
 * row, so searching through it kept ~500MB of cells alive at 500k rows. A
 * search must read values without materializing cells.
 */
test("a search does not build cell objects for every row", () => {
  const ctx = setup()
  act(() => ctx().table.setGlobalFilter("zzz"))
  const rows = ctx().table.getCoreRowModel().rows as unknown as {
    _cellsCache?: unknown
  }[]
  expect(rows.filter(r => r._cellsCache)).toHaveLength(0)
})
