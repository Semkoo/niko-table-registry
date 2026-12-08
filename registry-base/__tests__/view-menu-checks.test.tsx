/**
 * shadcn's newer `CommandItem` (vega styles, every base) appends its own
 * `ml-auto` check. Next to a row's own trailing check or count, the two split
 * the free space and ours lands mid-row. Each item ends with an empty
 * `command-shortcut` slot, shadcn's switch that hides the built-in one; this
 * checks every
 * View menu row carries that slot, so only our check shows, at the right edge.
 */
import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTableViewMenu } from "@/components/niko-table/components/data-table-view-menu"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; name: string; city: string }

const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name", meta: { label: "Name" } },
  { accessorKey: "city", header: "City", meta: { label: "City" } },
]

describe("view menu checkmarks", () => {
  it("hides the built-in item check so each row shows only its own", async () => {
    const user = userEvent.setup()
    await act(async () => {
      render(
        <DataTableRoot
          data={[{ id: "1", name: "Alice", city: "Oslo" }]}
          columns={columns}
          getRowId={row => row.id}
        >
          <DataTableViewMenu />
        </DataTableRoot>,
      )
    })
    await user.click(screen.getByRole("combobox", { name: /toggle columns/i }))

    const items = document.querySelectorAll('[data-slot="command-item"]')
    expect(items.length).toBe(2)
    for (const item of items) {
      expect(
        item.querySelector(':scope > [data-slot="command-shortcut"]'),
      ).not.toBeNull()
    }
  })
})
