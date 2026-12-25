/**
 * UI SDK tree: behaviour its own shapes could break. Calendars take ISO
 * `yyyy-MM-dd` days (a UTC parse would land a day early here: the project runs
 * with TZ=America/New_York), the view menu filters through `Command query`,
 * and menu parts throw outside a menu root. UI SDK popups are `popover`
 * elements jsdom never shows, so queries include hidden elements.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { TableColumnDateFilterMenu } from "@/components/niko-table/filters/table-column-date-filter"
import { TableColumnSliderFilterMenu } from "@/components/niko-table/filters/table-column-slider-filter"
import { TableDateFilter } from "@/components/niko-table/filters/table-date-filter"
import { TableInline } from "@/components/niko-table/filters/table-inline-filter"
import { TableViewMenu } from "@/components/niko-table/filters/table-view-menu"
import { GridDateCell } from "@/components/niko-table/grid/cells/grid-date-cell"
import type { DataTableColumnDef } from "@/components/niko-table/types"

// UI SDK waits for exit animations; jsdom has none.
Element.prototype.getAnimations ??= () => []

afterEach(cleanup)

/** Clicks the calendar day `n` of the shown month. */
async function pickDay(n: number) {
  const cells = await screen.findAllByRole("gridcell", { hidden: true })
  const cell = cells.find(c => c.textContent === String(n))!
  await userEvent.click(cell.firstElementChild ?? cell)
}

/** The two column methods the date filter calls. */
const column = (value: unknown) => ({
  getFilterValue: () => value,
  setFilterValue: vi.fn(),
  table: { store: { subscribe: () => ({ unsubscribe: () => {} }) } },
})

type Row = { id: string; created: number; price: number }
const data: Row[] = [
  { id: "1", created: Date.UTC(2026, 0, 2), price: 10 },
  { id: "2", created: Date.UTC(2026, 1, 3), price: 90 },
]
const columns: DataTableColumnDef<Row>[] = [
  {
    accessorKey: "created",
    header: "Created",
    meta: { label: "Created", variant: "date" },
    enableColumnFilter: true,
  },
  {
    accessorKey: "price",
    header: "Price",
    meta: { label: "Price", variant: "range" },
    enableColumnFilter: true,
  },
]

type RenderTable = {
  children: (
    table: ReturnType<typeof useDataTable<Row>>["table"],
  ) => React.ReactNode
}
const Probe = ({ children }: RenderTable) => children(useDataTable<Row>().table)
const InTable = ({ children }: RenderTable) => (
  <DataTableRoot data={data} columns={columns}>
    <Probe>{children}</Probe>
  </DataTableRoot>
)

describe("UI SDK tree", () => {
  it("date filter: a picked day is that local day", async () => {
    const col = column(new Date(2026, 9, 16).getTime())
    render(<TableDateFilter column={col as never} title="Placed" />)
    await userEvent.click(screen.getByRole("button", { name: /^Placed/ }))
    await pickDay(20)
    expect(col.setFilterValue).toHaveBeenLastCalledWith(
      new Date(2026, 9, 20).getTime(),
    )
  })

  it("date filter: a range reports both local days", async () => {
    const col = column([
      new Date(2026, 9, 1).getTime(),
      new Date(2026, 9, 2).getTime(),
    ])
    render(<TableDateFilter column={col as never} title="Placed" multiple />)
    await userEvent.click(screen.getByRole("button", { name: /^Placed/ }))
    await pickDay(20)
    await pickDay(22)
    expect(col.setFilterValue).toHaveBeenLastCalledWith([
      new Date(2026, 9, 20).getTime(),
      new Date(2026, 9, 22).getTime(),
    ])
  })

  it("inline filter: the date picked is that local day", async () => {
    const onFiltersChange = vi.fn()
    render(
      <InTable>
        {table => (
          <TableInline
            table={table}
            filters={[]}
            onFiltersChange={onFiltersChange}
          />
        )}
      </InTable>,
    )
    await userEvent.click(
      screen.getByRole("button", { name: /open filter command menu/i }),
    )
    await userEvent.click(
      (await screen.findAllByRole("option", { hidden: true })).find(
        o => o.textContent === "Created",
      )!,
    )
    await pickDay(20)
    const today = new Date()
    const picked = new Date(today.getFullYear(), today.getMonth(), 20)
    expect(onFiltersChange.mock.lastCall?.[0]).toEqual([
      expect.objectContaining({ id: "created", value: `${picked.getTime()}` }),
    ])
  })

  it("grid date cell commits the picked ISO day", async () => {
    const onCommit = vi.fn()
    const cell = { raw: "2026-10-16", value: "2026-10-16", status: "valid" }
    render(
      <GridDateCell
        cell={cell as never}
        isEditing
        isFocused
        isSelected={false}
        onCommit={onCommit}
        onEditingChange={() => {}}
      />,
    )
    await pickDay(20)
    expect(onCommit).toHaveBeenCalledWith(
      expect.objectContaining({ raw: "2026-10-20", value: "2026-10-20" }),
    )
  })

  it("standalone date and range column menus open outside a menu", async () => {
    render(
      <InTable>
        {table => (
          <>
            <TableColumnDateFilterMenu column={table.getColumn("created")!} />
            <TableColumnSliderFilterMenu column={table.getColumn("price")!} />
          </>
        )}
      </InTable>,
    )
    await userEvent.click(screen.getByRole("button", { name: /range/i }))
    expect(screen.getByText("Range Filter")).toBeTruthy()
    await userEvent.keyboard("{Escape}")
    await userEvent.click(screen.getByRole("button", { name: /by date/i }))
    expect(screen.getByText(/^Date (Range )?Filter$/)).toBeTruthy()
  })

  it("view menu search keeps only matching columns", async () => {
    render(<InTable>{table => <TableViewMenu table={table} />}</InTable>)
    await userEvent.click(
      screen.getByRole("combobox", { name: "Toggle columns" }),
    )
    const search = screen.getByRole("combobox", {
      name: "Search columns...",
      hidden: true,
    })
    // jsdom leaves focus on the trigger: type through the input event.
    fireEvent.input(search, { target: { value: "pri" } })
    const names = (await screen.findAllByRole("option", { hidden: true }))
      .map(o => o.textContent)
      .filter(Boolean)
    expect(names.join()).toMatch(/Price/)
    expect(names.join()).not.toMatch(/Created/)
  })
})
