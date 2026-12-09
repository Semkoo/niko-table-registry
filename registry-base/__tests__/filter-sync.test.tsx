/**
 * Filter-row sync shared by the filter menu and the inline filter:
 * - a row still waiting for a value must not filter the table
 * - Reset must clear OR filters held in `globalFilter`
 * - adding an inline filter must keep a text search in `globalFilter`
 * - a malformed filter in the URL must not crash the page
 */
import * as React from "react"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { DataTableFilterMenu } from "@/components/niko-table/components/data-table-filter-menu"
import { DataTableInlineFilter } from "@/components/niko-table/components/data-table-inline-filter"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { normalizeFiltersFromUrl } from "@/components/niko-table/lib/data-table"
import { rangeFilterValue } from "@/components/niko-table/lib/filter-functions"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; name: string; age: number; city: string }

const rows: Row[] = [
  { id: "1", name: "Alice", age: 30, city: "Oslo" },
  { id: "2", name: "Bob", age: 25, city: "Rome" },
  { id: "3", name: "Cara", age: 0, city: "Oslo" },
  // In Oslo but without an "a": tells "search AND city" from "city only".
  { id: "4", name: "Eve", age: 41, city: "Oslo" },
]

const name: DataTableColumnDef<Row> = {
  accessorKey: "name",
  header: "Name",
  enableColumnFilter: true,
  meta: { label: "Name", variant: "text" },
}
const age: DataTableColumnDef<Row> = {
  accessorKey: "age",
  header: "Age",
  enableColumnFilter: true,
  meta: { label: "Age", variant: "number" },
}
const city: DataTableColumnDef<Row> = {
  accessorKey: "city",
  header: "City",
  enableColumnFilter: true,
  meta: { label: "City", variant: "text" },
}

/** Shows the visible rows and lets a test set a text search. */
function Probe() {
  const { table } = useDataTable<Row>()
  return (
    <>
      <button onClick={() => table.setGlobalFilter("a")}>search-a</button>
      <output data-testid="rows">
        {table
          .getFilteredRowModel()
          .rows.map(r => r.original.name)
          .join(",")}
      </output>
    </>
  )
}
const visible = () => screen.getByTestId("rows").textContent

async function renderTable(
  columns: DataTableColumnDef<Row>[],
  filter: React.ReactNode,
) {
  await act(async () => {
    render(
      <DataTableRoot data={rows} columns={columns} getRowId={r => r.id}>
        {filter}
        <Probe />
      </DataTableRoot>,
    )
  })
}

const menuRows = () => document.querySelectorAll('[data-slot="sortable-item"]')

describe("filter sync", () => {
  it("a new filter row with no value leaves the table unfiltered", async () => {
    const user = userEvent.setup()
    // Age first, so the new row is a number filter (`eq ""` → `= 0` before).
    await renderTable([age, name], <DataTableFilterMenu />)
    await user.click(screen.getByRole("button", { name: /filter/i }))
    await user.click(await screen.findByRole("button", { name: /add filter/i }))
    await waitFor(() => expect(menuRows()).toHaveLength(1))
    expect(visible()).toBe("Alice,Bob,Cara,Eve")
  })

  it("Reset clears OR filters held in globalFilter", async () => {
    const user = userEvent.setup()
    await renderTable([name, age], <DataTableFilterMenu />)
    await user.click(screen.getByRole("button", { name: /filter/i }))
    // Two rows on one column go to globalFilter.
    await user.click(await screen.findByRole("button", { name: /add filter/i }))
    await user.click(await screen.findByRole("button", { name: /add filter/i }))
    const inputs = await screen.findAllByLabelText(/filter value/i)
    await user.type(inputs[0]!, "ali")
    await user.type(inputs[1]!, "bo")
    await waitFor(() => expect(visible()).not.toBe("Alice,Bob,Cara,Eve"))

    await user.click(screen.getByRole("button", { name: /reset filters/i }))
    await waitFor(() => expect(menuRows()).toHaveLength(0))
    await waitFor(() => expect(visible()).toBe("Alice,Bob,Cara,Eve"))
  })

  it("adding an inline filter keeps the text search", async () => {
    const user = userEvent.setup()
    await renderTable([name, city], <DataTableInlineFilter />)
    await user.click(screen.getByRole("button", { name: "search-a" }))
    expect(visible()).toBe("Alice,Cara")

    await user.click(
      screen.getByRole("button", { name: /open filter command menu/i }),
    )
    await user.click(await screen.findByRole("option", { name: /city/i }))
    await user.keyboard("oslo")
    const [first] = await screen.findAllByRole("option")
    await user.click(first!)
    // Search "a" AND city = oslo: Alice and Cara. With the search wiped,
    // Eve (Oslo, no "a") would show too.
    await waitFor(() => expect(visible()).toBe("Alice,Cara"))
  })
})

/**
 * AND / OR / mixed logic must be unchanged by the sync rewrite: these start
 * the uncontrolled menu from table state (as a URL restore does) and pass on
 * the code before and after it.
 */
describe("filter join logic", () => {
  const f = (
    id: "name" | "age" | "city",
    operator: string,
    value: string,
    joinOperator: "and" | "or",
    variant = "text",
  ) => ({
    id,
    operator,
    value,
    joinOperator,
    variant,
    filterId: `${id}-${value}`,
  })

  async function renderWith(initialState: object) {
    await act(async () => {
      render(
        <DataTableRoot
          data={rows}
          columns={[name, age, city]}
          getRowId={r => r.id}
          initialState={initialState}
        >
          <DataTableFilterMenu />
          <Probe />
        </DataTableRoot>,
      )
    })
  }

  it("OR across columns matches either rule", async () => {
    await renderWith({
      globalFilter: {
        joinOperator: "mixed",
        filters: [
          f("city", "ilike", "rome", "and"),
          f("age", "eq", "0", "or", "number"),
        ],
      },
    })
    await waitFor(() => expect(visible()).toBe("Bob,Cara"))
  })

  it("mixed AND/OR binds AND first", async () => {
    // (name has "a" AND city is oslo) OR name has "bob"
    await renderWith({
      globalFilter: {
        joinOperator: "mixed",
        filters: [
          f("name", "ilike", "a", "and"),
          f("city", "ilike", "oslo", "and"),
          f("name", "ilike", "bob", "or"),
        ],
      },
    })
    await waitFor(() => expect(visible()).toBe("Alice,Bob,Cara"))
  })

  it("AND across columns needs every rule", async () => {
    await renderWith({
      columnFilters: [
        { id: "name", value: f("name", "ilike", "a", "and") },
        { id: "city", value: f("city", "ilike", "oslo", "and") },
      ],
    })
    await waitFor(() => expect(visible()).toBe("Alice,Cara"))
  })
})

describe("normalizeFiltersFromUrl", () => {
  it("returns [] for anything that isn't an array", () => {
    expect(normalizeFiltersFromUrl({})).toEqual([])
    expect(normalizeFiltersFromUrl("x")).toEqual([])
    expect(normalizeFiltersFromUrl(null)).toEqual([])
  })

  it("drops entries that aren't filters and adds missing ids", () => {
    const out = normalizeFiltersFromUrl<Row>([
      null,
      42,
      { id: "name" },
      { id: "name", operator: "iLike", value: "a", variant: "text" },
    ])
    expect(out).toHaveLength(1)
    expect(out[0]!.filterId).toBe("name-iLike-text-a-0")
  })

  it("keeps the same array when every entry is complete", () => {
    const input = [
      {
        id: "name",
        operator: "iLike",
        value: "a",
        variant: "text",
        filterId: "f1",
      },
    ]
    expect(normalizeFiltersFromUrl(input)).toBe(input)
  })
})

/**
 * Switching filter styles: a slider writes a bare `[min, max]`; a filter
 * menu mounted afterwards must show it as a rule and keep filtering by it,
 * and the slider must read the menu's "is between" rule back.
 */
describe("filters carry across styles", () => {
  function SliderThenMenu() {
    const { table } = useDataTable<Row>()
    const [menu, setMenu] = React.useState(false)
    return (
      <>
        <button
          onClick={() => table.getColumn("age")?.setFilterValue([20, 35])}
        >
          slide
        </button>
        <button onClick={() => setMenu(true)}>to-menu</button>
        {menu ? <DataTableFilterMenu /> : null}
      </>
    )
  }

  it("the filter menu picks up a slider range", async () => {
    await renderTable([name, age, city], <SliderThenMenu />)
    await userEvent.click(screen.getByText("slide"))
    expect(visible()).toBe("Alice,Bob")

    await userEvent.click(screen.getByText("to-menu"))
    await userEvent.click(screen.getByRole("button", { name: /filter/i }))
    await waitFor(() => expect(menuRows()).toHaveLength(1))
    // The menu rewrote it as its own rule; the rows are still filtered.
    expect(visible()).toBe("Alice,Bob")
  })

  it("rangeFilterValue unwraps the menu's between and is rules", () => {
    const rule = { id: "age", operator: "between", value: ["20", "35"] }
    expect(rangeFilterValue(rule)).toEqual(["20", "35"])
    expect(rangeFilterValue([20, 35])).toEqual([20, 35])
    expect(rangeFilterValue({ id: "age", operator: "gt", value: "5" })).toEqual(
      { id: "age", operator: "gt", value: "5" },
    )
  })
})

/**
 * A column header filter (or faceted button, or clear button) changes the
 * table's filters while the filter menu or inline filter is on screen: they
 * must show the new filter, and drop it when it is cleared elsewhere.
 */
describe("filters set elsewhere show up live", () => {
  function HeaderLikeFilter() {
    const { table } = useDataTable<Row>()
    return (
      <>
        <button
          onClick={() =>
            table.getColumn("city")?.setFilterValue({
              id: "city",
              value: ["Rome"],
              variant: "multiSelect",
              operator: "in",
              filterId: "faceted-city",
              joinOperator: "and",
            })
          }
        >
          header-rome
        </button>
        <button onClick={() => table.resetColumnFilters()}>header-clear</button>
      </>
    )
  }

  it("the filter menu follows a header filter and its clear", async () => {
    await renderTable(
      [name, age, city],
      <>
        <HeaderLikeFilter />
        <DataTableFilterMenu />
      </>,
    )
    await userEvent.click(screen.getByText("header-rome"))
    expect(visible()).toBe("Bob")
    await userEvent.click(screen.getByRole("button", { name: /filter/i }))
    await waitFor(() => expect(menuRows()).toHaveLength(1))
    expect(visible()).toBe("Bob")

    await userEvent.keyboard("{Escape}")
    await userEvent.click(screen.getByText("header-clear"))
    await waitFor(() => expect(visible()).toBe("Alice,Bob,Cara,Eve"))
    await userEvent.click(screen.getByRole("button", { name: /filter/i }))
    await waitFor(() => expect(menuRows()).toHaveLength(0))
    expect(visible()).toBe("Alice,Bob,Cara,Eve")
  })

  it("a faceted pick next to OR rules applies to every OR group", async () => {
    const rule = (id: "name" | "age", operator: string, value: string) => ({
      id,
      operator,
      value,
      variant: id === "age" ? "number" : "text",
      filterId: `${id}-${value}`,
    })
    await act(async () => {
      render(
        <DataTableRoot
          data={rows}
          columns={[name, age, city]}
          getRowId={r => r.id}
          initialState={{
            globalFilter: {
              joinOperator: "mixed",
              filters: [
                { ...rule("name", "ilike", "bob"), joinOperator: "and" },
                { ...rule("age", "eq", "0"), joinOperator: "or" },
              ],
            },
          }}
        >
          <HeaderLikeFilter />
          <DataTableFilterMenu />
          <Probe />
        </DataTableRoot>,
      )
    })
    await waitFor(() => expect(visible()).toBe("Bob,Cara"))

    // (bob OR age 0) AND Rome: the menu shows it as bob AND Rome OR age 0
    // AND Rome, and the pick is not dropped when the menu writes it back.
    await userEvent.click(screen.getByText("header-rome"))
    await userEvent.click(screen.getByRole("button", { name: /filter/i }))
    await waitFor(() => expect(menuRows()).toHaveLength(4))
    expect(visible()).toBe("Bob")
  })

  it("the inline filter follows a header filter and its clear", async () => {
    await renderTable(
      [name, age, city],
      <>
        <HeaderLikeFilter />
        <DataTableInlineFilter />
      </>,
    )
    await userEvent.click(screen.getByText("header-rome"))
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "City" })).toBeTruthy(),
    )
    expect(visible()).toBe("Bob")

    await userEvent.click(screen.getByText("header-clear"))
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "City" })).toBeNull(),
    )
    expect(visible()).toBe("Alice,Bob,Cara,Eve")
  })
})

/**
 * A row carries its variant ("number", "multiSelect"...): the inline filter
 * picks its operator label and value control from it. The sync must write
 * it, and fill it in from the column for a stored row that has none.
 */
describe("filter rows keep their variant", () => {
  function State() {
    const { table } = useDataTable<Row>()
    return (
      <>
        <button
          onClick={() =>
            table.getColumn("age")?.setFilterValue({
              id: "age",
              operator: "between",
              value: ["20", "35"],
            })
          }
        >
          bare-between
        </button>
        <output data-testid="state">
          {JSON.stringify(table.state.columnFilters)}
        </output>
      </>
    )
  }
  const stored = () =>
    JSON.parse(screen.getByTestId("state").textContent ?? "[]")

  it("fills a missing variant from the column and writes it back", async () => {
    await renderTable(
      [name, age, city],
      <>
        <State />
        <DataTableInlineFilter />
      </>,
    )
    await userEvent.click(screen.getByText("bare-between"))
    // The inline filter shows the range's two number inputs with the values
    await waitFor(() =>
      expect(
        screen
          .getAllByRole("spinbutton")
          .map(i => (i as HTMLInputElement).value),
      ).toEqual(["20", "35"]),
    )
    expect(visible()).toBe("Alice,Bob")
    await waitFor(() => expect(stored()[0].value.variant).toBe("number"))
  })
})

/**
 * A custom widget can store a value the filter menu cannot show as a row
 * (here three entries). The menu must leave it in the table while it writes
 * its own rules; only "Reset filters" clears it.
 */
describe("values the menu cannot show stay in the table", () => {
  function CustomWidget() {
    const { table } = useDataTable<Row>()
    return (
      <>
        <button
          onClick={() => table.getColumn("age")?.setFilterValue([20, 35, "x"])}
        >
          custom
        </button>
        <output data-testid="age-filter">
          {JSON.stringify(table.getColumn("age")?.getFilterValue() ?? null)}
        </output>
        <output data-testid="filtered-columns">
          {table.state.columnFilters.map(cf => cf.id).join(",")}
        </output>
      </>
    )
  }
  const ageFilter = () => screen.getByTestId("age-filter").textContent
  const filteredColumns = () =>
    screen.getByTestId("filtered-columns").textContent

  async function addNameRule(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole("button", { name: /filter/i }))
    await user.click(await screen.findByRole("button", { name: /add filter/i }))
    await user.type(await screen.findByLabelText(/filter value/i), "ali")
    await waitFor(() => expect(filteredColumns()).toBe("name,age"))
  }

  it("adding and removing a menu rule keeps it", async () => {
    const user = userEvent.setup()
    await renderTable(
      [name, age, city],
      <>
        <CustomWidget />
        <DataTableFilterMenu />
      </>,
    )
    await user.click(screen.getByText("custom"))
    await addNameRule(user)
    expect(menuRows()).toHaveLength(1)
    expect(ageFilter()).toBe('[20,35,"x"]')

    await user.click(screen.getByRole("button", { name: /remove filter/i }))
    await waitFor(() => expect(menuRows()).toHaveLength(0))
    await waitFor(() => expect(filteredColumns()).toBe("age"))
    expect(ageFilter()).toBe('[20,35,"x"]')
  })

  it("Reset filters clears it", async () => {
    const user = userEvent.setup()
    await renderTable(
      [name, age, city],
      <>
        <CustomWidget />
        <DataTableFilterMenu />
      </>,
    )
    await user.click(screen.getByText("custom"))
    await addNameRule(user)
    await user.click(screen.getByRole("button", { name: /reset filters/i }))
    await waitFor(() => expect(filteredColumns()).toBe(""))
    expect(ageFilter()).toBe("null")
    expect(menuRows()).toHaveLength(0)
  })

  it("Reset filters also settles with OR rules held in globalFilter", async () => {
    const user = userEvent.setup()
    await renderTable(
      [name, age, city],
      <>
        <CustomWidget />
        <DataTableFilterMenu />
      </>,
    )
    await user.click(screen.getByText("custom"))
    await user.click(screen.getByRole("button", { name: /filter/i }))
    // Two rules on one column go to globalFilter.
    await user.click(await screen.findByRole("button", { name: /add filter/i }))
    await user.click(await screen.findByRole("button", { name: /add filter/i }))
    const inputs = await screen.findAllByLabelText(/filter value/i)
    await user.type(inputs[0]!, "ali")
    await user.type(inputs[1]!, "bo")
    await waitFor(() => expect(menuRows()).toHaveLength(2))
    expect(ageFilter()).toBe('[20,35,"x"]')

    await user.click(screen.getByRole("button", { name: /reset filters/i }))
    await waitFor(() => expect(filteredColumns()).toBe(""))
    await new Promise(resolve => setTimeout(resolve, 100))
    expect(menuRows()).toHaveLength(0)
    expect(visible()).toBe("Alice,Bob,Cara,Eve")
  })
})
