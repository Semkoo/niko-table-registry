import { act, render } from "@testing-library/react"
import { afterEach, beforeEach, expect, test, vi } from "vitest"

import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import type { DataTableColumnDef } from "@/components/niko-table/types"

interface Row {
  id: string
  name: string
}

const data: Row[] = [{ id: "r0", name: "Row 0" }]
const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name" },
]

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function setup() {
  let ctx: ReturnType<typeof useDataTable<Row>> | undefined
  function Grab() {
    ctx = useDataTable<Row>()
    return null
  }
  render(
    <DataTableRoot data={data} columns={columns} getRowId={r => r.id}>
      <Grab />
    </DataTableRoot>,
  )
  return () => ctx!
}

/**
 * #393: flash() started one timer per key, and each expiry copied the whole
 * set, so a 20,000-cell paste froze the tab ~1.4 s later (quadratic). One
 * flash call must expire in one batch.
 */
test("a big flash expires in one batch, not one timer per cell", () => {
  const ctx = setup()
  const cells = Array.from({ length: 20_000 }, (_, i) => ({
    rowId: `r${i}`,
    columnId: "name",
  }))
  const timeout = vi.spyOn(globalThis, "setTimeout")
  act(() => ctx().flashCells(cells, { scrollIntoView: false }))
  expect(timeout.mock.calls.length).toBeLessThan(10)
  expect(ctx().flashingCellKeys.size).toBe(20_000)

  act(() => vi.advanceTimersByTime(1400))
  expect(ctx().flashingCellKeys.size).toBe(0)
})

test("a caller emptying its array after flashing does not leave keys stuck", () => {
  const ctx = setup()
  const ids = ["a", "b"]
  act(() => ctx().flashRows(ids, { scrollIntoView: false }))
  ids.length = 0
  act(() => vi.advanceTimersByTime(2000))
  expect(ctx().flashingRowIds.size).toBe(0)
})

test("a newer flash on the same key is not cleared by the older batch", () => {
  const ctx = setup()
  act(() => ctx().flashRows(["a", "b"], { durationMs: 1000 }))
  act(() => vi.advanceTimersByTime(600))
  act(() => ctx().flashRows(["b"], { durationMs: 1000 }))

  act(() => vi.advanceTimersByTime(400))
  expect([...ctx().flashingRowIds]).toEqual(["b"])

  act(() => vi.advanceTimersByTime(600))
  expect(ctx().flashingRowIds.size).toBe(0)
})
