import { act, render } from "@testing-library/react"
import { afterEach, expect, test, vi } from "vitest"

import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { SYSTEM_COLUMN_IDS } from "@/components/niko-table/lib/constants"
import type { DataTableColumnDef } from "@/components/niko-table/types"

interface Row {
  id: string
  name: string
}

const ROWS = 5_000
const data: Row[] = Array.from({ length: ROWS }, (_, i) => ({
  id: `r${i}`,
  name: `Row ${i}`,
}))
const columns: DataTableColumnDef<Row>[] = [
  { id: SYSTEM_COLUMN_IDS.SELECT, size: 40 },
  { accessorKey: "name", header: "Name" },
]

afterEach(() => vi.restoreAllMocks())

/**
 * The provider used to hash the row selection (every selected id, sorted and
 * joined) on each selection change: ~60ms per select-all at 500k rows, for a
 * key that was never compared. Consumers must still see every change.
 */
test("select all reaches consumers without sorting every selected id", () => {
  const seen: number[] = []
  function Probe() {
    const { table } = useDataTable<Row>()
    seen.push(Object.keys(table.state.rowSelection).length)
    return null
  }
  let ctx: ReturnType<typeof useDataTable<Row>> | undefined
  function Grab() {
    ctx = useDataTable<Row>()
    return null
  }
  render(
    <DataTableRoot data={data} columns={columns} getRowId={r => r.id}>
      <Probe />
      <Grab />
    </DataTableRoot>,
  )

  const sort = vi.spyOn(Array.prototype, "sort")
  act(() => ctx!.table.toggleAllRowsSelected(true))
  const bigSorts = sort.mock.contexts.filter(
    c => Array.isArray(c) && c.length >= ROWS,
  )
  expect(bigSorts).toHaveLength(0)
  expect(seen.at(-1)).toBe(ROWS)

  act(() => ctx!.table.toggleAllRowsSelected(false))
  expect(seen.at(-1)).toBe(0)
})
