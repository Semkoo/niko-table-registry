/**
 * The View button used to carry `hidden lg:flex`, so below 1024px nobody
 * could show or hide columns. It must show at every width.
 */
import { readFileSync } from "node:fs"
import { act, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { DataTableViewDndMenu } from "@/components/niko-table/components/data-table-view-dnd-menu"
import { DataTableViewMenu } from "@/components/niko-table/components/data-table-view-menu"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; name: string }

const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name", meta: { label: "Name" } },
]

const menus = {
  DataTableViewMenu: <DataTableViewMenu />,
  DataTableViewDndMenu: (
    <DataTableViewDndMenu
      columnOrder={["name"]}
      onColumnOrderChange={() => {}}
    />
  ),
}

describe("View button at every width", () => {
  for (const [name, menu] of Object.entries(menus)) {
    it(`${name} is not hidden below a breakpoint`, async () => {
      await act(async () => {
        render(
          <DataTableRoot
            data={[{ id: "1", name: "Alice" }]}
            columns={columns}
            getRowId={row => row.id}
          >
            {menu}
          </DataTableRoot>,
        )
      })
      const button = screen.getByRole("combobox", { name: /toggle columns/i })
      expect(button.className.split(/\s+/)).not.toContain("hidden")
    })
  }

  it("no base tree hides the View button", () => {
    for (const base of ["base", "radix", "aria", "ui-sdk"]) {
      for (const file of ["table-view-menu", "table-view-dnd-menu"]) {
        const source = readFileSync(
          `src/registry/bases/${base}/niko-table/filters/${file}.tsx`,
          "utf8",
        )
        expect(source, `${base}/${file}`).not.toContain("hidden h-8 lg:flex")
      }
    }
  })
})
