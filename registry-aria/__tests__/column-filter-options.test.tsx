/**
 * React Aria tree: a column's date and range filter options render both
 * inside the column menu (a React Aria collection, which drops anything that
 * is not a menu node) and standalone in a popover (outside any collection,
 * where React Aria's collection parts cannot render).
 */
import { act, cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import {
  TableColumnDateFilterMenu,
  TableColumnDateFilterOptions,
} from "@/components/niko-table/filters/table-column-date-filter"
import {
  TableColumnSliderFilterMenu,
  TableColumnSliderFilterOptions,
} from "@/components/niko-table/filters/table-column-slider-filter"
import type { DataTableColumnDef } from "@/components/niko-table/types"

afterEach(cleanup)

type Row = { id: string; created: number; price: number }
const data: Row[] = [
  { id: "1", created: Date.UTC(2026, 0, 2), price: 10 },
  { id: "2", created: Date.UTC(2026, 1, 3), price: 90 },
]
const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "created", header: "Created", meta: { variant: "date" } },
  { accessorKey: "price", header: "Price", meta: { variant: "range" } },
]

function Filters({ standalone }: { standalone: boolean }) {
  const { table } = useDataTable<Row>()
  const created = table.getColumn("created")!
  const price = table.getColumn("price")!
  if (standalone)
    return (
      <>
        <TableColumnDateFilterMenu column={created} />
        <TableColumnSliderFilterMenu column={price} />
      </>
    )
  return (
    <DropdownMenuTrigger defaultOpen>
      <Button>Column</Button>
      <DropdownMenu>
        <DropdownMenuItem>Sort</DropdownMenuItem>
        <TableColumnDateFilterOptions column={created} />
        <TableColumnSliderFilterOptions column={price} />
      </DropdownMenu>
    </DropdownMenuTrigger>
  )
}

const renderFilters = (standalone: boolean) =>
  render(
    <DataTableRoot
      data={data}
      columns={columns}
      getRowId={row => row.id}
      config={{ enableFilters: true }}
    >
      <Filters standalone={standalone} />
    </DataTableRoot>,
  )

describe("column filter options", () => {
  it("render inside a column menu", () => {
    renderFilters(false)
    const menu = screen.getByRole("menu")
    expect(menu.textContent).toContain("Sort")
    expect(menu.textContent).toContain("Date Range Filter")
    expect(menu.textContent).toContain("Range Filter")
    // The labels are the menu's section headers, not plain markup.
    expect(
      [...menu.querySelectorAll("header")].map(header => header.textContent),
    ).toEqual(
      expect.arrayContaining([expect.stringContaining("Date Range Filter")]),
    )
  })

  it.each([
    ["date", "Filter by date", "Date Range Filter"],
    ["range", "Filter by range", "Range Filter"],
  ])("render standalone in a popover (%s)", async (_, trigger, label) => {
    renderFilters(true)
    await act(async () => screen.getByRole("button", { name: trigger }).click())
    expect((await screen.findByRole("dialog")).textContent).toContain(label)
  })
})
