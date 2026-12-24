/**
 * Small filter additions (#518), run on each base:
 * - a filter button looks applied while its filter is on
 * - a date filter's extra choices find rows a day cannot
 * - the search box says when a search is running
 * - a column's `meta.description` describes both slider inputs
 */
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, test } from "vitest"
import { DataTableDateFilter } from "@/components/niko-table/components/data-table-date-filter"
import { DataTableFilterMenu } from "@/components/niko-table/components/data-table-filter-menu"
import { DataTableSearchFilter } from "@/components/niko-table/components/data-table-search-filter"
import { DataTableSliderFilter } from "@/components/niko-table/components/data-table-slider-filter"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import type {
  DataTableCellContext,
  DataTableColumnDef,
  DataTableFilterFn,
  DataTableHeaderContext,
  DataTableInitialState,
} from "@/components/niko-table/types"

afterEach(cleanup)

type Row = { name: string; price: number; day: number | string | null }
const day = new Date(2026, 6, 10).getTime()
const data: Row[] = [
  { name: "dated", price: 10, day },
  { name: "later", price: 50, day: day + 5 * 86_400_000 },
  { name: "tba", price: 90, day: "tba" },
  { name: "none", price: 90, day: null },
]

// The pre-bound types (#519) need no `DataTableFeatures` at the call site.
const header = (ctx: DataTableHeaderContext<Row>) => ctx.column.id
const cell = (ctx: DataTableCellContext<Row>) => String(ctx.getValue())
const startsWith: DataTableFilterFn<Row> = (row, id, value) =>
  String(row.getValue(id)).startsWith(String(value))

const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "name", header, cell, filterFn: startsWith },
  {
    accessorKey: "price",
    header,
    meta: { label: "Price", variant: "range", description: "From your data" },
  },
  { accessorKey: "day", header, meta: { label: "Day", variant: "dateRange" } },
]
const options = [
  { label: "To be announced", value: "tba" },
  { label: "No date set", value: "empty" },
]

function Probe() {
  const { table } = useDataTable<Row>()
  return (
    <output data-testid="rows">
      {table
        .getFilteredRowModel()
        .rows.map(row => row.original.name)
        .join(",")}
    </output>
  )
}

function setup(
  children: React.ReactNode,
  initialState?: DataTableInitialState,
) {
  render(
    <DataTableRoot data={data} columns={columns} initialState={initialState}>
      {children}
      <Probe />
    </DataTableRoot>,
  )
  return userEvent.setup()
}
const rows = () => screen.getByTestId("rows").textContent
// By text: UI SDK keeps a popover `visibility: hidden` without a real layout.
const choice = async (name: string) =>
  within(await screen.findByLabelText("Day choices"))
    .getByText(name)
    .closest("button")!

test("choices add up, next to the dates, and the button looks applied", async () => {
  const user = setup(
    <DataTableDateFilter accessorKey="day" multiple options={options} />,
    { columnFilters: [{ id: "day", value: [day, day] }] },
  )
  await waitFor(() => expect(rows()).toBe("dated"))

  await user.click(screen.getByText("Day"))
  await user.click(await choice("To be announced"))
  await waitFor(() => expect(rows()).toBe("dated,tba"))
  await user.click(await choice("No date set"))
  await waitFor(() => expect(rows()).toBe("dated,tba,none"))
  expect((await choice("No date set")).getAttribute("aria-pressed")).toBe(
    "true",
  )

  await user.click(await choice("To be announced"))
  await waitFor(() => expect(rows()).toBe("dated,none"))
})

test("without `multiple`, a choice replaces the day and turns off again", async () => {
  const user = setup(
    <DataTableDateFilter accessorKey="day" options={options} />,
    { columnFilters: [{ id: "day", value: day }] },
  )
  await user.click(screen.getByText("Day"))
  await user.click(await choice("No date set"))
  await waitFor(() => expect(rows()).toBe("none"))
  await user.click(await choice("No date set"))
  await waitFor(() => expect(rows()).toBe("dated,later,tba,none"))
})

test("the filter menu leaves a date filter with choices alone", async () => {
  setup(<DataTableFilterMenu />, {
    columnFilters: [{ id: "day", value: ["tba", "empty"] }],
  })
  await new Promise(resolve => setTimeout(resolve, 50))
  expect(rows()).toBe("tba,none")
})

test("a filter button is dashed until its filter is on", async () => {
  setup(<DataTableDateFilter accessorKey="day" options={options} />, {
    columnFilters: [{ id: "day", value: ["empty"] }],
  })
  const trigger = screen.getByText("Day").closest("[class*=border-primary]")
  expect(trigger).not.toBeNull()
  expect(trigger!.className).not.toContain("border-dashed")
  cleanup()

  setup(<DataTableDateFilter accessorKey="day" />)
  expect(screen.getByText("Day").closest(".border-dashed")).not.toBeNull()
})

test("the search box says when a search is running", () => {
  setup(<DataTableSearchFilter isSearching />)
  expect(screen.getByText("Searching").getAttribute("role")).toBe("status")
  cleanup()
  setup(<DataTableSearchFilter />)
  expect(screen.queryByText("Searching")).toBeNull()
  // No empty live region in a table that never says it is searching.
  expect(document.querySelector("span[role=status]")).toBeNull()
})

test("a column's description describes both slider inputs", async () => {
  const user = setup(<DataTableSliderFilter accessorKey="price" />)
  await user.click(screen.getByText("Price"))
  for (const name of ["Price minimum value", "Price maximum value"]) {
    const input = await screen.findByLabelText(name)
    const ids = input.getAttribute("aria-describedby")?.split(" ") ?? []
    expect(ids.map(id => document.getElementById(id)?.textContent)).toContain(
      "From your data",
    )
  }
})
