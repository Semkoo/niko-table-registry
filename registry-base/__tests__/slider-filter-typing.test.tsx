/**
 * The Min and Max fields of a range filter were keyed by the current range, so
 * every accepted keystroke remounted the field: focus dropped and the next
 * digit landed nowhere ("50" became "5"). They must stay mounted while typing
 * and still follow a range changed from outside (slider, Clear, URL).
 */
import * as React from "react"
import { act, cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it } from "vitest"

import type { ColumnFiltersState } from "@tanstack/react-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { TableSliderFilter } from "@/components/niko-table/filters/table-slider-filter"
import { TableColumnSliderFilterMenu } from "@/components/niko-table/filters/table-column-slider-filter"
import { TableRangeFilter } from "@/components/niko-table/filters/table-range-filter"
import type {
  DataTableColumnDef,
  ExtendedColumnFilter,
} from "@/components/niko-table/types"

type Row = { id: string; price: number }

const rows: Row[] = [10, 40, 60, 90].map((price, i) => ({
  id: String(i),
  price,
}))

const columns: DataTableColumnDef<Row>[] = [
  {
    accessorKey: "price",
    header: "Price",
    meta: { label: "Price", range: [0, 100] },
  },
]

const variants = ["toolbar", "column menu"] as const
type Variant = (typeof variants)[number]

function Filter({ variant }: { variant: Variant }) {
  const { table } = useDataTable<Row>()
  const column = table.getColumn("price")!
  return variant === "toolbar" ? (
    <TableSliderFilter column={column} />
  ) : (
    <TableColumnSliderFilterMenu column={column} />
  )
}

async function renderFilter(variant: Variant) {
  const user = userEvent.setup()
  // Mirrors a URL-backed table: the caller owns columnFilters state.
  const seen: {
    filters: ColumnFiltersState
    setFilters?: (next: ColumnFiltersState) => void
  } = { filters: [] }

  function Harness() {
    const [state, setState] = React.useState<ColumnFiltersState>([])
    seen.filters = state
    seen.setFilters = setState
    return (
      <DataTableRoot
        data={rows}
        columns={columns}
        getRowId={row => row.id}
        state={{ columnFilters: state }}
        onColumnFiltersChange={updater =>
          setState(prev =>
            typeof updater === "function" ? updater(prev) : updater,
          )
        }
      >
        <Filter variant={variant} />
      </DataTableRoot>
    )
  }

  await act(async () => {
    render(<Harness />)
  })
  const trigger =
    variant === "toolbar"
      ? screen.getByRole("button", { name: /price/i })
      : screen.getByRole("button", { name: /filter by range/i })
  await user.click(trigger)
  return {
    user,
    seen,
    setFromOutside: (next: ColumnFiltersState) =>
      act(async () => seen.setFilters?.(next)),
    min: () => screen.getByLabelText("Price minimum value") as HTMLInputElement,
    max: () => screen.getByLabelText("Price maximum value") as HTMLInputElement,
  }
}

function DirectRangeFilter({
  initialValue,
  seen,
}: {
  initialValue: string[]
  seen: { value: string[] }
}) {
  const { table } = useDataTable<Row>()
  const column = table.getColumn("price")!
  const [value, setValue] = React.useState(initialValue)
  seen.value = value

  const filter: ExtendedColumnFilter<Row> = {
    filterId: "price-range",
    id: "price",
    variant: "range",
    operator: "between",
    value,
  }

  return (
    <TableRangeFilter
      filter={filter}
      column={column}
      inputId="price-range"
      onFilterUpdate={(_filterId, updates) => {
        if (Array.isArray(updates.value)) {
          seen.value = updates.value as string[]
          setValue(updates.value as string[])
        }
      }}
    />
  )
}

async function renderDirectRange(initialValue: string[]) {
  const user = userEvent.setup()
  const seen = { value: initialValue }

  await act(async () => {
    render(
      <DataTableRoot data={rows} columns={columns} getRowId={row => row.id}>
        <DirectRangeFilter initialValue={initialValue} seen={seen} />
      </DataTableRoot>,
    )
  })

  return {
    user,
    seen,
    min: () => screen.getByLabelText("Price minimum value") as HTMLInputElement,
    max: () => screen.getByLabelText("Price maximum value") as HTMLInputElement,
  }
}

afterEach(cleanup)

describe("TableRangeFilter", () => {
  it("rejects Min values above an explicit Max of 0", async () => {
    const { user, seen, min } = await renderDirectRange(["0", "0"])

    await user.tripleClick(min())
    await user.keyboard("50")

    expect(seen.value).toEqual(["0", "0"])
  })

  it("allows Max when the opposite URL bound is non-numeric", async () => {
    const { user, seen, max } = await renderDirectRange(["abc", ""])

    await user.tripleClick(max())
    await user.keyboard("50")

    expect(seen.value).toEqual(["abc", "50"])
  })
})

describe.each(variants)("%s range filter fields", variant => {
  it("keeps focus and every digit while typing in Min", async () => {
    const { user, seen, min } = await renderFilter(variant)
    const field = min()
    await user.tripleClick(field)
    await user.keyboard("50")

    expect(min()).toBe(field)
    expect(document.activeElement).toBe(field)
    expect(field.value).toBe("50")
    expect(seen.filters).toEqual([{ id: "price", value: [50, 100] }])
  })

  it("keeps focus and every digit while typing in Max", async () => {
    const { user, seen, max } = await renderFilter(variant)
    const field = max()
    await user.tripleClick(field)
    await user.keyboard("75")

    expect(document.activeElement).toBe(field)
    expect(field.value).toBe("75")
    expect(seen.filters).toEqual([{ id: "price", value: [0, 75] }])
  })

  it("shows a range changed from outside", async () => {
    const { setFromOutside, min, max } = await renderFilter(variant)
    await setFromOutside([{ id: "price", value: [20, 80] }])
    expect(min().value).toBe("20")
    expect(max().value).toBe("80")

    await setFromOutside([])
    expect(min().value).toBe("0")
    expect(max().value).toBe("100")
  })

  it("keeps what is typed in Min when Max changes", async () => {
    const { user, seen, setFromOutside, min, max } = await renderFilter(variant)
    await setFromOutside([{ id: "price", value: [20, 40] }])
    // "5" is applied on the way; 50 is above the maximum, so it is not.
    await user.tripleClick(min())
    await user.keyboard("50")
    await user.tripleClick(max())
    await user.keyboard("60")

    expect(seen.filters).toEqual([{ id: "price", value: [5, 60] }])
    expect(max().value).toBe("60")
    expect(min().value).toBe("50")
  })

  it("Clear drops text that never became a value", async () => {
    const { user, min, max } = await renderFilter(variant)
    // Pasted, so no digit is applied on the way: 150 is above the column's
    // maximum, and the range never changes.
    await user.tripleClick(min())
    await user.paste("150")
    expect(min().value).toBe("150")
    await user.click(screen.getAllByRole("button", { name: /clear/i }).at(-1)!)

    expect(min().value).toBe("0")
    expect(max().value).toBe("100")
  })

  it("a filter cleared from outside drops text that never became a value", async () => {
    const { user, setFromOutside, min, max } = await renderFilter(variant)
    await setFromOutside([{ id: "price", value: [0, 80] }])
    await user.tripleClick(min())
    await user.paste("150")
    expect(min().value).toBe("150")

    // Another control (DataTableClearFilter) removes the filter: only Max
    // changes, and Min must not keep "150" with no filter active.
    await setFromOutside([])
    expect(min().value).toBe("0")
    expect(max().value).toBe("100")
  })

  it("a full-range filter cleared from outside drops unfinished text", async () => {
    const { user, setFromOutside, min } = await renderFilter(variant)
    await setFromOutside([{ id: "price", value: [0, 100] }])
    await user.tripleClick(min())
    await user.paste("150")

    // Neither bound changes here; only the filter goes away.
    await setFromOutside([])
    expect(min().value).toBe("0")
  })

  it('keeps the minus sign while typing "-0"', async () => {
    const { user, min } = await renderFilter(variant)
    const field = min()
    await user.tripleClick(field)
    await user.keyboard("-0")
    expect(field.value).toBe("-0")
  })

  it("renders a filter value that is not a number", async () => {
    // NaN never equals itself, so comparing the bounds with !== set state on
    // every render and React stopped with "Too many re-renders".
    const { setFromOutside, max } = await renderFilter(variant)
    await setFromOutside([{ id: "price", value: ["abc", 80] }])
    expect(max().value).toBe("80")
  })
})

describe("TableSliderFilter match count", () => {
  it("skips blank cells, as the filter does, and counts a real 0", async () => {
    const user = userEvent.setup()
    const prices = [0, "0", "  ", "", null, 5]
    render(
      <DataTableRoot
        data={prices.map((price, i) => ({ id: String(i), price }) as Row)}
        columns={columns}
        getRowId={row => row.id}
      >
        <Filter variant="toolbar" />
      </DataTableRoot>,
    )
    await user.click(screen.getByRole("button", { name: /price/i }))
    expect(
      screen.getByText("Price", { selector: "p" }).nextSibling,
    ).toHaveProperty("textContent", "3")
  })
})
