/**
 * Which cells a search reads, and that the option counts of a faceted filter
 * follow the same rows as the table.
 */
import { filterFn_includesString } from "@tanstack/react-table"
import { act, cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { FILTER_VARIANTS } from "@/components/niko-table/lib/constants"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Person = {
  name: string
  note: string
  team: string
  active: boolean
  joined: Date
}

const people: Person[] = [
  {
    name: "Ada",
    note: "zebra",
    team: "Red",
    active: true,
    joined: new Date(2026, 0, 5),
  },
  {
    name: "Bob",
    note: "lion",
    team: "Blue",
    active: false,
    joined: new Date(2026, 6, 14, 9, 30),
  },
]

const columns: DataTableColumnDef<Person>[] = [
  { accessorKey: "name", filterFn: filterFn_includesString },
  { accessorKey: "note", enableGlobalFilter: false },
  {
    accessorKey: "team",
    meta: { label: "Team", variant: FILTER_VARIANTS.SELECT },
  },
  { accessorKey: "active" },
  { accessorKey: "joined" },
]

function setup(props?: object) {
  let context: ReturnType<typeof useDataTable<Person>> | undefined
  function Grab() {
    context = useDataTable<Person>()
    return null
  }
  const view = (props?: object) => (
    <DataTableRoot
      data={people}
      columns={columns}
      // No filter piece renders here to turn filtering on.
      config={{ enableFilters: true, manualFiltering: false }}
      {...props}
    >
      <Grab />
    </DataTableRoot>
  )
  const { rerender } = render(view(props))
  const names = () =>
    context!.table.getFilteredRowModel().rows.map(row => row.original.name)
  return {
    names,
    rerender: (props: object) => rerender(view(props)),
    /** Searches and returns the names left. */
    search: (text: string) => {
      act(() => context!.table.setGlobalFilter(text))
      return names()
    },
    filter: (id: keyof Person, value: unknown) =>
      act(() => context!.table.getColumn(id)!.setFilterValue(value)),
    /** The number beside a team in its filter. */
    countOf: (team: string) =>
      context!.generatedOptionsMap.team?.find(({ value }) => value === team)
        ?.count,
  }
}

afterEach(cleanup)

describe("a search", () => {
  it("skips a column with enableGlobalFilter: false", () => {
    const { search } = setup()
    expect(search("zebra")).toEqual([])
    expect(search("ada")).toEqual(["Ada"])
  })

  it("reads a column with no filter only when enableGlobalFilter is true", () => {
    const { search, rerender } = setup()
    const noFilter = (extra?: object) =>
      columns.map(column => ({
        ...column,
        enableColumnFilter: false,
        ...("accessorKey" in column && column.accessorKey === "name"
          ? extra
          : undefined),
      }))
    rerender({ columns: noFilter() })
    expect(search("ada")).toEqual([])
    rerender({ columns: noFilter({ enableGlobalFilter: true }) })
    expect(search("bob")).toEqual(["Bob"])
    expect(search("red")).toEqual([])
  })

  it("works with column filters off for the whole table", () => {
    const { search } = setup({ enableColumnFilters: false })
    expect(search("ada")).toEqual(["Ada"])
    expect(search("zebra")).toEqual([])
  })

  it("reads a date as its day, not its time or time zone", () => {
    const { search } = setup()
    expect(search("jul 14")).toEqual(["Bob"])
    expect(search("2026")).toEqual(["Ada", "Bob"])
    for (const text of ["gmt", "time", "standard", "daylight", "09:30"])
      expect(search(text), text).toEqual([])
  })

  it("reads yes/no values", () => {
    expect(setup().search("true")).toEqual(["Ada"])
  })

  it("follows the columns when they change", () => {
    const { search, rerender } = setup()
    expect(search("zebra")).toEqual([])
    rerender({
      columns: columns.map(column => ({ ...column, enableGlobalFilter: true })),
    })
    expect(search("zebr")).toEqual(["Ada"])
  })
})

/**
 * A filtered column leaves out its own filter when it counts its options, so
 * it cannot use the table's filtered rows: it filters them itself, and must
 * call the filter functions the way TanStack does.
 */
describe("the counts of a filtered column", () => {
  it("prepare the value of TanStack's own filter functions", () => {
    const { filter, names, countOf } = setup()
    filter("name", "ADA")
    filter("team", ["Blue"])
    expect(names()).toEqual([])
    expect(countOf("Red")).toBe(1)
  })

  it("follow a search function of your own", () => {
    const { filter, search, countOf } = setup({
      globalFilterFn: filterFn_includesString,
    })
    filter("team", ["Blue"])
    expect(search("ADA")).toEqual([])
    expect(countOf("Red")).toBe(1)
  })
})
