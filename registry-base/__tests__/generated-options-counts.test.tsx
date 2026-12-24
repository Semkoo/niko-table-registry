import { render } from "@testing-library/react"
import { afterEach, expect, test, vi } from "vitest"

import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { useGeneratedOptions } from "@/components/niko-table/hooks/use-generated-options"
import type { GenerateOptionsConfig } from "@/components/niko-table/hooks/use-generated-options"
import { countRowValues } from "@/components/niko-table/lib/filter-rows"
import type { DataTableColumnDef, Option } from "@/components/niko-table/types"

vi.mock("@/components/niko-table/lib/filter-rows", async importOriginal => {
  const original =
    await importOriginal<
      typeof import("@/components/niko-table/lib/filter-rows")
    >()
  return { ...original, countRowValues: vi.fn(original.countRowValues) }
})

type Row = { name: string; status: string }
const data: Row[] = [
  { name: "a", status: "open" },
  { name: "b", status: "open" },
  { name: "c", status: "done" },
]
const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "name" },
  { accessorKey: "status", meta: { variant: "select" } },
]

function optionsWith(config: GenerateOptionsConfig) {
  let options: Option[] = []
  function Probe() {
    const { table } = useDataTable<Row>()
    vi.mocked(countRowValues).mockClear()
    options = useGeneratedOptions(table, config).status ?? []
    return null
  }
  render(
    <DataTableRoot
      data={data}
      columns={columns}
      config={{ enableFilters: true }}
      initialState={{ globalFilter: "a" }}
    >
      <Probe />
    </DataTableRoot>,
  )
  const walked = vi.mocked(countRowValues).mock.calls.map(([rows]) => rows)
  return { options, walked: walked.map(rows => rows.length) }
}

afterEach(() => vi.clearAllMocks())

/** A walk over every row takes seconds at 500,000 rows (#535). */
test("hidden counts are not computed", () => {
  const { options, walked } = optionsWith({
    showCounts: false,
    dynamicCounts: false,
  })
  expect(options).toEqual([{ value: "open", label: "Open", count: undefined }])
  expect(walked).toEqual([1])
})

test("shown counts still cover every row", () => {
  const { options } = optionsWith({ dynamicCounts: false })
  expect(options).toEqual([{ value: "open", label: "Open", count: 2 }])
})
