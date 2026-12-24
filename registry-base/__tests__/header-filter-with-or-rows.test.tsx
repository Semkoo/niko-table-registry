/**
 * A column header filter set while the filter menu holds OR rows applies on
 * top of them, and shows in the menu. It used to be dropped.
 */
import { useEffect, useState } from "react"
import { act, cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it } from "vitest"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTable } from "@/components/niko-table/core/data-table"
import {
  DataTableBody,
  DataTableHeader,
} from "@/components/niko-table/core/data-table-structure"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableColumnHeader } from "@/components/niko-table/components/data-table-column-header"
import { DataTableColumnFacetedFilterMenu } from "@/components/niko-table/components/data-table-column-faceted-filter"
import { DataTableFilterMenu } from "@/components/niko-table/components/data-table-filter-menu"
import {
  filtersFromTable,
  useSyncFiltersWithTable,
} from "@/components/niko-table/hooks/use-sync-filters-with-table"
import type {
  DataTableColumnDef,
  ExtendedColumnFilter,
} from "@/components/niko-table/types"

type Row = { name: string; cat: string; n: number }

const data: Row[] = [
  { name: "a", cat: "x", n: 1 },
  { name: "b", cat: "x", n: 9 },
  { name: "c", cat: "y", n: 1 },
  { name: "d", cat: "y", n: 5 },
]

const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "name", meta: { label: "Name", variant: "text" } },
  {
    accessorKey: "cat",
    header: () => (
      <DataTableColumnHeader>
        <span>Cat</span>
        <DataTableColumnFacetedFilterMenu multiple />
      </DataTableColumnHeader>
    ),
    meta: {
      label: "Cat",
      variant: "select",
      options: [
        { label: "X", value: "x" },
        { label: "Y", value: "y" },
      ],
    },
  },
  { accessorKey: "n", header: "N", meta: { label: "N", variant: "number" } },
]

const nIs = (
  value: string,
  joinOperator: "and" | "or",
): ExtendedColumnFilter<Row> => ({
  id: "n",
  value,
  operator: "eq",
  variant: "number",
  filterId: `n${value}`,
  joinOperator,
})

type Table = ReturnType<typeof useDataTable<Row>>["table"]

function ReadTable({ onRead }: { onRead: (table: Table) => void }) {
  const { table } = useDataTable<Row>()
  useEffect(() => {
    onRead(table)
  })
  return null
}

const names = () =>
  Array.from(document.querySelectorAll("tbody tr"))
    .map(row => row.firstElementChild?.textContent)
    .join("")

async function pick(option: string) {
  const user = userEvent.setup()
  const header = screen.getByRole("columnheader", { name: /^Cat/ })
  await user.click(
    within(header).getByRole("button", { name: "Filter column" }),
  )
  await user.click(await screen.findByRole("option", { name: option }))
  await user.keyboard("{Escape}")
}

afterEach(cleanup)

describe("a column header filter on top of OR rows", () => {
  it.each([true, false])("filter menu on the page: %s", async hasMenu => {
    let table!: Table
    const filters = () => filtersFromTable(table)
    await act(async () => {
      render(
        <DataTableRoot
          data={data}
          columns={columns}
          initialState={{
            globalFilter: {
              filters: [nIs("1", "and"), nIs("9", "or")],
              joinOperator: "mixed",
            },
          }}
        >
          <ReadTable onRead={t => (table = t)} />
          {hasMenu && <DataTableFilterMenu />}
          <DataTable>
            <DataTableHeader />
            <DataTableBody />
          </DataTable>
        </DataTableRoot>,
      )
    })
    expect(names()).toBe("abc")

    await pick("X")
    expect(names()).toBe("ab")
    expect(filters().map(f => [f.joinOperator, f.id])).toEqual([
      ["and", "n"],
      ["and", "cat"],
      ["or", "n"],
      ["and", "cat"],
    ])
    expect(new Set(filters().map(f => f.filterId)).size).toBe(4)

    if (!hasMenu) return
    // Another filter on that column takes the first one's place.
    await act(async () =>
      table.getColumn("cat")?.setFilterValue({
        id: "cat",
        value: ["y"],
        operator: "in",
        variant: "multiSelect",
        filterId: "cat-y",
        joinOperator: "and",
      }),
    )
    expect(names()).toBe("c")
    expect(filters()).toHaveLength(4)
  })
})

/** Two rules on one column share the place of OR rows: `globalFilter` (#534). */
describe("a header range next to the menu's rules on the same column", () => {
  let table!: Table
  let setRules!: (rules: ExtendedColumnFilter<Row>[]) => void
  let rules: ExtendedColumnFilter<Row>[]

  function Menu() {
    const context = useDataTable<Row>()
    const [filters, setFilters] = useState<ExtendedColumnFilter<Row>[]>([])
    useSyncFiltersWithTable(context.table, filters, false, setFilters)
    useEffect(() => {
      table = context.table
      setRules = setFilters
      rules = filters
    }, [context.table, filters])
    return null
  }
  const rule = (
    operator: "gt" | "lt",
    value: string,
  ): ExtendedColumnFilter<Row> => ({
    ...nIs(value, "and"),
    operator,
    filterId: `${operator}${value}`,
  })
  const setHeader = (range: [number, number]) =>
    act(async () => table.getColumn("n")?.setFilterValue(range))

  async function renderMenu() {
    await act(async () => {
      render(
        <DataTableRoot data={data} columns={columns}>
          <Menu />
          <DataTable>
            <DataTableHeader />
            <DataTableBody />
          </DataTable>
        </DataTableRoot>,
      )
    })
  }

  it("keeps the rules, and replaces only its own last range", async () => {
    await renderMenu()
    await act(async () => setRules([rule("gt", "2"), rule("lt", "10")]))
    expect(names()).toBe("bd")
    await setHeader([0, 6])
    expect(names()).toBe("d")
    await setHeader([0, 9])
    expect(names()).toBe("bd")
    expect(rules).toHaveLength(3)
  })

  it("replaces a range that was there before the rules", async () => {
    await renderMenu()
    await setHeader([0, 6])
    await act(async () => setRules([...rules, rule("gt", "2")]))
    expect(names()).toBe("d")
    await setHeader([0, 9])
    expect(names()).toBe("bd")
    expect(rules).toHaveLength(2)
  })
})
