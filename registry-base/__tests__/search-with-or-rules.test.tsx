/**
 * The search text and the filter menu's OR rules share TanStack's one
 * `globalFilter`. Neither may remove the other, in any order.
 */
import * as React from "react"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { DataTableClearFilter } from "@/components/niko-table/components/data-table-clear-filter"
import { DataTableFilterMenu } from "@/components/niko-table/components/data-table-filter-menu"
import { DataTableSearchFilter } from "@/components/niko-table/components/data-table-search-filter"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import {
  getSearchText,
  withSearchText,
} from "@/components/niko-table/lib/data-table"
import type {
  DataTableColumnDef,
  GlobalFilter,
} from "@/components/niko-table/types"

type Row = { id: string; brand: string; kind: string }
const data: Row[] = [
  { id: "1", brand: "apple", kind: "phone" },
  { id: "2", brand: "apple", kind: "laptop" },
  { id: "3", brand: "sony", kind: "phone" },
  { id: "4", brand: "sony", kind: "tv" },
  { id: "5", brand: "nike", kind: "shoe" },
]
const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "brand", header: "Brand", meta: { label: "Brand" } },
  { accessorKey: "kind", header: "Kind", meta: { label: "Kind" } },
]
const rule = (id: keyof Row, value: string, joinOperator: "and" | "or") => ({
  id,
  value,
  operator: "eq",
  variant: "text",
  filterId: `${id}-${value}`,
  joinOperator,
})
/** brand is apple OR kind is phone: rows 1, 2 and 3. */
const appleOrPhone = {
  filters: [rule("brand", "apple", "and"), rule("kind", "phone", "or")],
  joinOperator: "mixed",
}

let setGlobalFilter: (value: GlobalFilter) => void
function Probe() {
  const { table } = useDataTable<Row>()
  React.useEffect(() => {
    setGlobalFilter = table.setGlobalFilter
  })
  return (
    <output data-testid="rows">
      {table
        .getFilteredRowModel()
        .rows.map(r => r.original.id)
        .join(",")}
    </output>
  )
}
const box = () => screen.getByRole("textbox")
const menu = () => screen.getByRole("button", { name: /^filter/i })
const shows = (ids: string) =>
  waitFor(() => expect(screen.getByTestId("rows").textContent).toBe(ids))

async function renderTable(globalFilter: GlobalFilter, debounceMs?: number) {
  await act(async () => {
    render(
      <DataTableRoot
        data={data}
        columns={columns}
        getRowId={r => r.id}
        initialState={{ globalFilter }}
      >
        <DataTableSearchFilter debounceMs={debounceMs} />
        <DataTableFilterMenu />
        <DataTableClearFilter />
        <Probe />
      </DataTableRoot>,
    )
  })
  return userEvent.setup()
}

describe("search with OR rules", () => {
  it("a search narrows the rules, and clearing it leaves them", async () => {
    const user = await renderTable(appleOrPhone)
    await shows("1,2,3")
    await user.type(box(), "sony")
    await shows("3")
    expect(box()).toHaveProperty("value", "sony")
    expect(menu().textContent).toContain("2")

    await user.click(screen.getByRole("button", { name: /clear search/i }))
    await shows("1,2,3")
    expect(menu().textContent).toContain("2")
  })

  it("rules added in the menu keep the search, and so does removing them", async () => {
    const user = await renderTable("sony")
    await user.click(menu())
    const add = await screen.findByRole("button", { name: /add filter/i })
    await user.click(add)
    await user.click(add)
    // Two rules on one column: no row is both, so nothing shows.
    const inputs = await screen.findAllByLabelText(/filter value/i)
    await user.type(inputs[0]!, "son")
    await shows("3,4")
    await user.type(inputs[1]!, "app")
    await shows("")
    expect(document.querySelector("[role=search] input")).toHaveProperty(
      "value",
      "sony",
    )

    await user.click(screen.getByRole("button", { name: /reset filters/i }))
    await shows("3,4")
  })

  it("rules that arrive while a letter waits are kept", async () => {
    const user = await renderTable("", 150)
    await user.type(box(), "sony")
    await act(async () => setGlobalFilter(appleOrPhone))
    await shows("3")
    expect(menu().textContent).toContain("2")
  })

  it("the clear button removes both", async () => {
    const user = await renderTable(withSearchText(appleOrPhone, "sony"))
    await shows("3")
    await user.click(screen.getByRole("button", { name: /^(reset|clear)$/i }))
    await shows("1,2,3,4,5")
    expect(box()).toHaveProperty("value", "")
  })
})

describe("getSearchText and withSearchText", () => {
  it("read and set the text, with and without rules", () => {
    const both = withSearchText(appleOrPhone, "sony")
    expect(both).toEqual({ ...appleOrPhone, search: "sony" })
    expect(getSearchText(both)).toBe("sony")
    expect(withSearchText(both, "")).toEqual(appleOrPhone)
    expect(withSearchText("old", "new")).toBe("new")
    expect(withSearchText(null, "new")).toBe("new")
    for (const none of ["", null, undefined, appleOrPhone])
      expect(getSearchText(none)).toBe("")
  })
})
