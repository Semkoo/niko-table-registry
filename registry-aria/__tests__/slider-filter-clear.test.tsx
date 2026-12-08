/**
 * React Aria tree: the footer Clear button of the toolbar range filter must
 * drop text typed in Min or Max that never became a value, as the Clear icon
 * on the trigger does. It only cleared the filter value, so with no filter
 * active the range did not change and the typed text stayed.
 */
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, it } from "vitest"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { TableSliderFilter } from "@/components/niko-table/filters/table-slider-filter"
import type { DataTableColumnDef } from "@/components/niko-table/types"

afterEach(cleanup)

type Row = { id: string; price: number }
const data: Row[] = [
  { id: "1", price: 10 },
  { id: "2", price: 90 },
]
const columns: DataTableColumnDef<Row>[] = [
  {
    accessorKey: "price",
    header: "Price",
    meta: { label: "Price", variant: "range", range: [0, 100] },
  },
]

function Filter() {
  const { table } = useDataTable<Row>()
  return <TableSliderFilter column={table.getColumn("price")!} />
}

it("the footer Clear button drops text that never became a value", async () => {
  const user = userEvent.setup()
  render(
    <DataTableRoot data={data} columns={columns}>
      <Filter />
    </DataTableRoot>,
  )
  await user.click(screen.getByRole("button", { name: /price/i }))
  const min = (await screen.findByLabelText(/min/i)) as HTMLInputElement
  await user.tripleClick(min)
  await user.paste("150")
  expect(min.value).toBe("150")

  await user.click(screen.getByRole("button", { name: "Clear Price filter" }))
  expect(min.value).toBe("0")
})
