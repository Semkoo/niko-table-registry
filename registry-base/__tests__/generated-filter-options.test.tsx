import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { DataTableFilterMenu } from "@/components/niko-table/components/data-table-filter-menu"
import { DataTableInlineFilter } from "@/components/niko-table/components/data-table-inline-filter"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import type { DataTableColumnDef, Option } from "@/components/niko-table/types"

type Row = { id: string; status: string }

const firstRow = [{ id: "1", status: "active" }]
const bothRows = [...firstRow, { id: "2", status: "inactive" }]

function statusColumns(options?: Option[]): DataTableColumnDef<Row>[] {
  return [
    {
      accessorKey: "status",
      header: "Status",
      enableColumnFilter: true,
      meta: {
        label: "Status",
        variant: "select",
        ...(options ? { options } : {}),
      },
    },
  ]
}

async function openStatusOptions(
  kind: "menu" | "inline",
  user: ReturnType<typeof userEvent.setup>,
) {
  if (kind === "menu") {
    await user.click(screen.getByRole("button", { name: /^filter$/i }))
    await user.click(await screen.findByRole("button", { name: /add filter/i }))
    await user.click(await screen.findByLabelText("Status filter value"))
    return
  }

  await user.click(
    screen.getByRole("button", { name: /open filter command menu/i }),
  )
  await user.click(await screen.findByRole("option", { name: "Status" }))
}

describe("generated filter options", () => {
  it.each([
    ["filter menu", "menu", <DataTableFilterMenu key="menu" />],
    ["inline filter", "inline", <DataTableInlineFilter key="inline" />],
  ] as const)(
    "%s keeps generated options out of column metadata",
    async (_, kind, filter) => {
      const user = userEvent.setup()
      const columns = statusColumns()
      const meta = columns[0]!.meta!
      const table = (data: Row[]) => (
        <DataTableRoot data={data} columns={columns} getRowId={row => row.id}>
          {filter}
        </DataTableRoot>
      )

      const view = render(table(firstRow))
      await openStatusOptions(kind, user)
      expect(
        await screen.findByRole("option", { name: /^active/i }),
      ).toBeTruthy()
      expect(meta.options).toBeUndefined()

      await act(async () => view.rerender(table(bothRows)))

      await waitFor(() =>
        expect(screen.getByRole("option", { name: /^inactive/i })).toBeTruthy(),
      )
      expect(meta.options).toBeUndefined()
    },
  )

  it.each([
    [
      "filter menu",
      "menu",
      <DataTableFilterMenu key="menu" mergeStrategy="augment" />,
    ],
    [
      "inline filter",
      "inline",
      <DataTableInlineFilter key="inline" mergeStrategy="augment" />,
    ],
  ] as const)(
    "%s does not augment caller-owned options in place",
    async (_, kind, filter) => {
      const user = userEvent.setup()
      const options: Option[] = [
        { label: "Available", value: "active" },
        { label: "Unavailable", value: "inactive" },
      ]
      const original = structuredClone(options)
      const columns = statusColumns(options)

      render(
        <DataTableRoot
          data={bothRows}
          columns={columns}
          getRowId={row => row.id}
        >
          {filter}
        </DataTableRoot>,
      )
      await openStatusOptions(kind, user)

      expect(options).toEqual(original)
      expect(columns[0]!.meta?.options).toBe(options)
    },
  )

  it.each([
    ["filter menu", "menu", <DataTableFilterMenu key="menu" />],
    ["inline filter", "inline", <DataTableInlineFilter key="inline" />],
  ] as const)(
    "%s keeps static options when data is a one-page subset",
    async (_, kind, filter) => {
      const user = userEvent.setup()
      const columns = statusColumns([
        { label: "Active", value: "active" },
        { label: "Inactive", value: "inactive" },
      ])

      render(
        <DataTableRoot
          data={firstRow}
          columns={columns}
          getRowId={row => row.id}
        >
          {filter}
        </DataTableRoot>,
      )

      await openStatusOptions(kind, user)
      expect(
        (await screen.findAllByRole("option", { name: /^active/i })).length,
      ).toBeGreaterThan(0)
      expect(
        (await screen.findAllByRole("option", { name: /^inactive/i })).length,
      ).toBeGreaterThan(0)
    },
  )

  it.each([
    ["filter menu", "menu", <DataTableFilterMenu key="menu" />],
    ["inline filter", "inline", <DataTableInlineFilter key="inline" />],
  ] as const)(
    "%s falls back to generated options when meta.options is empty",
    async (_, kind, filter) => {
      const user = userEvent.setup()
      const columns = statusColumns([])

      render(
        <DataTableRoot
          data={bothRows}
          columns={columns}
          getRowId={row => row.id}
        >
          {filter}
        </DataTableRoot>,
      )

      await openStatusOptions(kind, user)
      expect(
        (await screen.findAllByRole("option", { name: /^active/i })).length,
      ).toBeGreaterThan(0)
      expect(
        (await screen.findAllByRole("option", { name: /^inactive/i })).length,
      ).toBeGreaterThan(0)
    },
  )
})
