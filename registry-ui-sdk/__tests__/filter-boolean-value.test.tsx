/**
 * The inline filter: a boolean filter with no value must
 * not read as "False".
 */
import { cleanup, render, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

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

describe.each([["inline filter", DataTableInlineFilter]])(
  "%s boolean value",
  (_name, Filter) => {
    it.each([
      ["", "Select a value..."],
      ["true", "True"],
      ["false", "False"],
    ])("value %j reads %j", async (value, label) => {
      render(
        <DataTableRoot
          data={data}
          columns={columns}
          initialState={{ columnFilters: filterState(value) }}
        >
          <Filter />
        </DataTableRoot>,
      )
      await waitFor(() =>
        expect(
          [...document.querySelectorAll('[data-slot="select-trigger"]')].map(
            el => el.textContent?.replace("▼", ""),
          ),
        ).toContain(label),
      )
    })
  },
)
