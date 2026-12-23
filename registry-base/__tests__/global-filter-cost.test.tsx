import { useTable } from "@tanstack/react-table"
import { act, render, renderHook } from "@testing-library/react"
import { afterEach, expect, test, vi } from "vitest"

import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { FILTER_VARIANTS } from "@/components/niko-table/lib/constants"
import { features } from "@/components/niko-table/lib/data-table-features"
import { canSearchColumn } from "@/components/niko-table/lib/filter-functions"
import type { DataTableColumnDef } from "@/components/niko-table/types"

interface Row {
  id: string
  a: string
  b: string
  c: string
  d: string
  status: string
  note?: string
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
  // No row has a value for these two.
  { accessorKey: "note", header: "Note" },
  { id: "actions", cell: () => "Open" },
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
 * (10s per keystroke at 500k rows). It must cost one check per cell, however
 * many filters count their options from the rows it leaves.
 */
test("a search checks each cell once, not once per column or filter", () => {
  const ctx = setup()
  const lower = vi.spyOn(String.prototype, "toLowerCase")
  act(() => ctx().table.setGlobalFilter("zzz"))
  expect(ctx().table.getFilteredRowModel().rows).toHaveLength(0)
  const cells = ROWS * (COLS.length + 1)
  // The Status counts read the table's own filtered rows: no second pass.
  expect(lower.mock.calls.length).toBeLessThan(cells * 1.5)
})

/**
 * `row.getAllCells()` builds a cell object per column and caches it on the
 * row, so searching through it kept ~500MB of cells alive at 500k rows. A
 * search must read values without materializing cells: not to match a row, nor
 * to see that a column has no value to search (TanStack's own check builds
 * every row's cells looking for one: 3s per keystroke at 1M rows).
 */
test("a search does not build cell objects", () => {
  const ctx = setup()
  act(() => ctx().table.setGlobalFilter("zzz"))
  const rows = ctx().table.getCoreRowModel().rows as unknown as {
    _cellsCache?: unknown
  }[]
  expect(rows.filter(r => r._cellsCache)).toHaveLength(0)
})

test("a search reads the columns TanStack would", () => {
  const values: Record<string, unknown[]> = {
    text: ["a", "b"],
    empty: ["", null],
    number: [0, 1],
    boolean: [true, false],
    date: [new Date(0), new Date(1)],
    textLater: [null, "b"],
    noValue: [null, undefined],
  }
  const columns: DataTableColumnDef<{ index: number }>[] = [
    ...Object.keys(values).map(id => ({
      id,
      accessorFn: (row: { index: number }) => values[id][row.index],
    })),
    { id: "display", cell: () => "x" },
    { id: "forced", enableGlobalFilter: true, accessorFn: () => true },
    { id: "forcedDisplay", enableGlobalFilter: true, cell: () => "x" },
    { id: "off", enableGlobalFilter: false, accessorFn: () => "a" },
  ]
  const data = [{ index: 0 }, { index: 1 }]
  const searched = (options: object) =>
    renderHook(() => useTable({ features, columns, data, ...options }))
      .result.current.getAllLeafColumns()
      .filter(column => column.getCanGlobalFilter())
      .map(column => column.id)
  const tanStack = searched({})
  expect(tanStack).toEqual(["text", "empty", "number", "textLater", "forced"])
  expect(searched({ getColumnCanGlobalFilter: canSearchColumn })).toEqual(
    tanStack,
  )
})
