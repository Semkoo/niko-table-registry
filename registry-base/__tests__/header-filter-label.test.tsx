/**
 * The column-header faceted filter must honour `meta.formatOptionLabel`, like
 * the toolbar filter does, also on columns that are not select variants.
 */
import { act, render, screen } from "@testing-library/react"
import { expect, test } from "vitest"

import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { TableColumnFacetedFilterMenu } from "@/components/niko-table/filters/table-column-faceted-filter"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; brand: string }
const data: Row[] = [
  { id: "1", brand: "apple" },
  { id: "2", brand: "dell" },
]
const columns: DataTableColumnDef<Row>[] = [
  {
    accessorKey: "brand",
    header: "Brand",
    meta: { formatOptionLabel: (v: string) => `Brand: ${v.toUpperCase()}` },
  },
]

function HeaderFilter() {
  const { table } = useDataTable<Row>()
  return (
    <TableColumnFacetedFilterMenu
      column={table.getColumn("brand")!}
      table={table}
      title="Brand"
    />
  )
}

test("header filter options use formatOptionLabel", async () => {
  render(
    <DataTableRoot
      data={data}
      columns={columns}
      getRowId={r => r.id}
      config={{ enableFilters: true }}
    >
      <HeaderFilter />
    </DataTableRoot>,
  )
  await act(async () => screen.getAllByRole("button")[0]!.click())
  expect(await screen.findByText("Brand: APPLE")).toBeTruthy()
  expect(screen.getByText("Brand: DELL")).toBeTruthy()
})
