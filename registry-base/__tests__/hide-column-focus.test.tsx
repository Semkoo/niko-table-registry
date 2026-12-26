/** Hiding a column removes the button that had focus: focus stays in the table. */
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it } from "vitest"

import { DataTableColumnActions } from "@/components/niko-table/components/data-table-column-actions"
import { DataTableColumnHeader } from "@/components/niko-table/components/data-table-column-header"
import { DataTableColumnHideOptions } from "@/components/niko-table/components/data-table-column-hide"
import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import {
  DataTableBody,
  DataTableHeader,
} from "@/components/niko-table/core/data-table-structure"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; name: string; city: string }
const data: Row[] = [{ id: "1", name: "Ada", city: "Oslo" }]
const columns: DataTableColumnDef<Row>[] = [
  {
    accessorKey: "name",
    header: () => (
      <DataTableColumnHeader>
        <DataTableColumnActions>
          <DataTableColumnHideOptions />
        </DataTableColumnActions>
      </DataTableColumnHeader>
    ),
  },
  { accessorKey: "city", header: "City" },
]

const table = (visible: Record<string, boolean>) => (
  <DataTableRoot
    data={data}
    columns={columns}
    state={{ columnVisibility: visible }}
  >
    <DataTable>
      <DataTableHeader />
      <DataTableBody />
    </DataTable>
  </DataTableRoot>
)

it("moves focus to the table after Hide Column", async () => {
  const user = userEvent.setup()
  const { container } = render(
    <DataTableRoot data={data} columns={columns}>
      <DataTable>
        <DataTableHeader />
        <DataTableBody />
      </DataTable>
    </DataTableRoot>,
  )
  screen.getByRole("button", { name: "Column Actions" }).focus()
  await user.keyboard("{Enter}")
  await user.click(await screen.findByRole("menuitem", { name: "Hide Column" }))

  await waitFor(() => expect(screen.queryByText("Ada")).toBeNull())
  expect(document.activeElement).toBe(
    container.querySelector("[data-slot=table-container]"),
  )
})

it("takes no focus when it was not in the table", () => {
  const { rerender } = render(table({}))
  rerender(table({ name: false }))
  expect(screen.queryByText("Ada")).toBeNull()
  expect(document.activeElement).toBe(document.body)
})
