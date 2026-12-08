/**
 * With no body scroller registered (the plain DnD bodies), scrollRowIntoView
 * must scroll the row in its own table, not a same-index row in another
 * table on the page.
 */
import { act, render, screen } from "@testing-library/react"
import { expect, test, vi } from "vitest"

import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { useDataTableScroll } from "@/components/niko-table/hooks/use-data-table-scroll"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string }
const columns: DataTableColumnDef<Row>[] = [{ accessorKey: "id" }]

function ScrollButton() {
  const { scrollRowIntoView } = useDataTableScroll()
  return <button onClick={() => scrollRowIntoView(0)}>scroll</button>
}

function Table({ name, withButton }: { name: string; withButton?: boolean }) {
  return (
    <DataTableRoot data={[{ id: "1" }]} columns={columns}>
      {withButton && <ScrollButton />}
      <DataTable>
        <tbody>
          <tr data-row-index={0} data-testid={name}>
            <td />
          </tr>
        </tbody>
      </DataTable>
    </DataTableRoot>
  )
}

test("scrolls the row in its own table", () => {
  const scrolled: string[] = []
  vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (
    this: Element,
  ) {
    scrolled.push(this.getAttribute("data-testid") ?? "")
  })
  render(
    <>
      <Table name="first" />
      <Table name="second" withButton />
    </>,
  )
  act(() => screen.getByText("scroll").click())
  expect(scrolled).toEqual(["second"])
})
