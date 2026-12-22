/**
 * The clear icon inside an active filter's button is a control of its own: it
 * must work with Enter and Space, not only a click (#501).
 */
import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it } from "vitest"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { TableDateFilter } from "@/components/niko-table/filters/table-date-filter"
import { TableSliderFilter } from "@/components/niko-table/filters/table-slider-filter"
import type { DataTableColumnDef } from "@/components/niko-table/types"

afterEach(cleanup)

type Row = { price: number; day: number }
const day = new Date(2026, 6, 10).getTime()
const data: Row[] = [
  { price: 10, day },
  { price: 90, day: day + 86_400_000 },
]
const columns: DataTableColumnDef<Row>[] = [
  {
    accessorKey: "price",
    header: "Price",
    meta: { label: "Price", variant: "range", range: [0, 100] },
  },
  {
    accessorKey: "day",
    header: "Day",
    meta: { label: "Day", variant: "date" },
  },
]

function Filter({ id }: { id: string }) {
  const { table } = useDataTable<Row>()
  const column = table.getColumn(id)!
  return id === "price" ? (
    <TableSliderFilter column={column} title="Price" />
  ) : (
    <TableDateFilter column={column} title="Day" />
  )
}

describe.each([
  ["price", [5, 50]],
  ["day", day],
])("%s filter clear icon", (id, value) => {
  it.each(["{Enter}", " "])("clears on %j without opening", async key => {
    const user = userEvent.setup()
    render(
      <DataTableRoot
        data={data}
        columns={columns}
        initialState={{ columnFilters: [{ id, value }] }}
      >
        <Filter id={id} />
      </DataTableRoot>,
    )
    screen.getByRole("button", { name: /^Clear .* filter$/ }).focus()
    await user.keyboard(key)
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /^Clear/ })).toBeNull(),
    )
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole("button"))
  })
})

it("the slider's count leaves out blank cells, as its filter does", async () => {
  const user = userEvent.setup()
  render(
    <DataTableRoot
      data={[{ price: 0 }, { price: "" }, { price: null }]}
      columns={[
        {
          accessorKey: "price",
          header: "Price",
          meta: { label: "Price", variant: "range", range: [0, 100] },
        },
      ]}
    >
      <Filter id="price" />
    </DataTableRoot>,
  )
  await user.click(screen.getByRole("button", { name: "Price" }))
  const dialog = await screen.findByRole("dialog")
  expect(dialog.querySelector("p + span")?.textContent).toBe("1")
})
