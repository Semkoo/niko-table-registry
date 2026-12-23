/**
 * The filter menu and the inline filter: a boolean filter with no value must
 * not read as "False", and every filter row keeps an id of its own.
 */
import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it } from "vitest"

import { DataTableFilterMenu } from "@/components/niko-table/components/data-table-filter-menu"
import { DataTableInlineFilter } from "@/components/niko-table/components/data-table-inline-filter"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; active: boolean }
const data: Row[] = [
  { id: "1", active: true },
  { id: "2", active: false },
]
const columns: DataTableColumnDef<Row>[] = [
  {
    accessorKey: "active",
    header: "Active",
    meta: { label: "Active", variant: "boolean" },
  },
]
const filterItems = () =>
  document.querySelectorAll<HTMLElement>(
    '[data-slot="sortable-item"], [role="listitem"]',
  )

afterEach(cleanup)

function filterState(value: unknown) {
  return [
    {
      id: "active",
      value: {
        id: "active",
        value,
        operator: "eq",
        variant: "boolean",
        filterId: "f1",
        joinOperator: "and",
      },
    },
  ]
}

describe.each([
  ["filter menu", DataTableFilterMenu],
  ["inline filter", DataTableInlineFilter],
])("%s boolean value", (name, Filter) => {
  it.each([
    ["", "Select a value..."],
    ["true", "True"],
    ["false", "False"],
  ])("value %j reads %j", async (value, label) => {
    const user = userEvent.setup()
    render(
      <DataTableRoot
        data={data}
        columns={columns}
        initialState={{ columnFilters: filterState(value) }}
      >
        <Filter />
      </DataTableRoot>,
    )
    if (name === "filter menu") {
      await user.click(screen.getByRole("button", { name: /filter/i }))
    }
    await waitFor(() =>
      expect(
        [...document.querySelectorAll('[data-slot="select-trigger"]')].map(el =>
          el.textContent?.replace("▼", ""),
        ),
      ).toContain(label),
    )
  })
})

it("removes one filter row, not its twin, after a remove and an add", async () => {
  const user = userEvent.setup()
  render(
    <DataTableRoot data={data} columns={columns}>
      <DataTableFilterMenu />
    </DataTableRoot>,
  )
  await user.click(screen.getByRole("button", { name: /filter/i }))
  const add = () =>
    user.click(screen.getByRole("button", { name: /add filter/i }))
  const removeAt = (index: number) => {
    const buttons = filterItems()[index]!.querySelectorAll("button")
    return user.click(buttons[buttons.length - 2]!)
  }
  await screen.findByRole("button", { name: /add filter/i })
  await add()
  await add()
  await add()
  await removeAt(0)
  await waitFor(() => expect(filterItems()).toHaveLength(2))
  await add()
  await waitFor(() => expect(filterItems()).toHaveLength(3))
  await removeAt(2)
  await waitFor(() => expect(filterItems()).toHaveLength(2))
})
