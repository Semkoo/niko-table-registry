/** The slider and date filters, in the toolbar and in a column's header. */
import { render, screen, waitFor, within } from "@testing-library/svelte"
import userEvent from "@testing-library/user-event"
import type { ComponentProps } from "svelte"
import { describe, expect, it, vi } from "vitest"
import type { DataTableColumns } from "#lib/components/niko-table/types.js"
import SliderDate, { type Item } from "./fixtures/SliderDate.svelte"
import { firstCells, textOf } from "./helpers"
import { rawBox } from "./state.svelte"

type Filters = { id: string; value: unknown }[]
type Props = ComponentProps<typeof SliderDate>
const DAY = 86_400_000
const day = new Date(2026, 6, 10).getTime()
const at = (date: number) => new Date(2026, 6, date).getTime()
const items: Item[] = [
  { id: "dated", price: 10, day: day + DAY / 2 },
  { id: "later", price: 50, day: day + 5 * DAY },
  { id: "tba", price: 90, day: "tba" },
  { id: "none", price: 90, day: null },
]
const choices = [
  { label: "To be announced", value: "tba" },
  { label: "No date set", value: "empty" },
]
const columns: DataTableColumns<Item> = [
  { accessorKey: "id", header: "Id" },
  {
    accessorKey: "price",
    meta: {
      label: "Price",
      variant: "range",
      range: [0, 100],
      description: "From your data",
    },
  },
  { accessorKey: "day", meta: { label: "Day", variant: "dateRange" } },
]

function setup(props: Partial<Props>, start: Filters = []) {
  const filters = rawBox<Filters>(start)
  const { container } = render(SliderDate, {
    data: items,
    columns,
    ...props,
    get filters() {
      return filters.value
    },
    set filters(value: Filters) {
      filters.value = value
    },
  })
  return {
    user: userEvent.setup(),
    filters,
    shown: () => firstCells(container).join(),
  }
}
const button = (name: string | RegExp) => screen.getByRole("button", { name })
const opener = () => document.querySelector("button[aria-haspopup]")!

describe.each([
  ["toolbar", undefined],
  ["header menu", "menu"],
  ["actions menu", "actions"],
] as const)("slider filter in the %s", (_, inHeader) => {
  async function open(
    start: Filters = [],
    onValueChange = vi.fn(),
    range?: [number, number],
  ) {
    const slider = { onValueChange, range }
    const table = setup({ slider, inHeader }, start)
    await table.user.click(opener())
    const field = (end: string) =>
      screen.getByLabelText<HTMLInputElement>(`Price ${end} value`)
    await screen.findByLabelText("Price minimum value")
    return {
      ...table,
      onValueChange,
      min: () => field("minimum"),
      max: () => field("maximum"),
    }
  }

  it("keeps focus and every digit while typing", async () => {
    const { user, filters, min, max, onValueChange } = await open()
    const field = min()
    await user.tripleClick(field)
    await user.keyboard("50")
    expect(min()).toBe(field)
    expect(document.activeElement).toBe(field)
    expect(field.value).toBe("50")
    expect(filters.value).toEqual([{ id: "price", value: [50, 100] }])
    expect(onValueChange).toHaveBeenLastCalledWith([50, 100])
    await user.tripleClick(max())
    await user.keyboard("75")
    expect(filters.value).toEqual([{ id: "price", value: [50, 75] }])
  })

  it("keeps a number between two stops of the slider", async () => {
    const { user, filters, min } = await open()
    await user.tripleClick(min())
    await user.keyboard("12.5")
    expect(min().value).toBe("12.5")
    expect(filters.value).toEqual([{ id: "price", value: [12.5, 100] }])
  })

  it("an empty field changes nothing until there is a number", async () => {
    const { user, filters, min } = await open([
      { id: "price", value: [20, 40] },
    ])
    await user.clear(min())
    expect(min().value).toBe("")
    expect(filters.value).toEqual([{ id: "price", value: [20, 40] }])
  })

  it("follows a range set elsewhere, and its clear", async () => {
    const { filters, min, max } = await open()
    filters.value = [{ id: "price", value: [20, 80] }]
    await waitFor(() => expect(min().value).toBe("20"))
    expect(max().value).toBe("80")
    filters.value = []
    await waitFor(() => expect(min().value).toBe("0"))
    expect(max().value).toBe("100")
  })

  it("turns a reversed range around, and writes nothing by itself", async () => {
    const { user, filters, min, max } = await open([], undefined, [100, 0])
    expect([min().value, max().value]).toEqual(["0", "100"])
    expect(filters.value).toEqual([])
    await user.tripleClick(min())
    await user.keyboard("50")
    expect(filters.value).toEqual([{ id: "price", value: [50, 100] }])
  })

  it("only shows a range that is out of bounds: it changes nothing", async () => {
    const start = [{ id: "price", value: [33.3, 5000] }]
    const { filters, onValueChange, max } = await open(start)
    expect(max().value).toBe("5000")
    const values = screen
      .getAllByRole("slider")
      .map(thumb => thumb.getAttribute("aria-valuenow"))
    expect(values).toEqual(["33.3", "100"])
    expect(filters.value).toBe(start)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it("keeps what is typed in one field when the other changes", async () => {
    const { user, filters, min, max } = await open([
      { id: "price", value: [20, 40] },
    ])
    // "5" is applied on the way; 50 is above the maximum, so it is not.
    await user.tripleClick(min())
    await user.keyboard("50")
    await user.tripleClick(max())
    await user.keyboard("60")
    expect(filters.value).toEqual([{ id: "price", value: [5, 60] }])
    expect(min().value).toBe("50")
  })

  it("Clear drops text that never became a value", async () => {
    const { user, min, onValueChange } = await open()
    await user.tripleClick(min())
    await user.paste("150")
    expect(min().value).toBe("150")
    await user.click(
      screen.getAllByRole("button", { name: "Clear Price filter" }).at(-1)!,
    )
    await waitFor(() => expect(min().value).toBe("0"))
    expect(onValueChange).toHaveBeenLastCalledWith(undefined)
  })

  it("a full range cleared elsewhere drops unfinished text", async () => {
    const { user, filters, min } = await open([
      { id: "price", value: [0, 100] },
    ])
    await user.tripleClick(min())
    await user.paste("150")
    filters.value = []
    await waitFor(() => expect(min().value).toBe("0"))
  })

  it("moves by keyboard, and names its thumbs and fields", async () => {
    const { user, shown, min } = await open()
    expect(screen.getByRole("group", { name: "Price slider" })).toBeTruthy()
    const thumbs = screen.getAllByRole("slider")
    expect(thumbs.map(thumb => thumb.getAttribute("aria-label"))).toEqual([
      "Price minimum",
      "Price maximum",
    ])
    thumbs[0]!.focus()
    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}")
    await waitFor(() => expect(min().value).toBe("15"))
    expect(shown()).toBe("later,tba,none")
    const described = min().getAttribute("aria-describedby")!
    expect(document.getElementById(described)?.textContent?.trim()).toBe(
      "From your data",
    )
  })
})

describe("toolbar slider filter", () => {
  it("counts the rows in the range, without blank cells", async () => {
    const { user } = setup({
      slider: {},
      data: [0, "0", "  ", "", null, 5].map((price, id) => ({ id, price })),
    })
    await user.click(button("Price"))
    const dialog = await screen.findByRole("dialog")
    expect(dialog.querySelector("p + span")?.textContent).toBe("3")
  })

  it("shows the range with its unit, and reports changes", async () => {
    const onValueChange = vi.fn()
    const { user } = setup(
      {
        slider: { title: "Cost", unit: "$", min: 0, max: 50, onValueChange },
      },
      [{ id: "price", value: ["10", "40"] }],
    )
    expect(textOf(button(/^Cost/))).toContain("10 - 40 $")
    await user.click(button("Clear Cost filter"))
    expect(onValueChange).toHaveBeenLastCalledWith(undefined)
    await user.click(button("Cost"))
    const max =
      await screen.findByLabelText<HTMLInputElement>("Cost maximum value")
    expect(max.value).toBe("50")
  })

  it("takes its bounds from the rows, widened to whole steps", async () => {
    const { user } = setup({
      slider: { accessorKey: "id" },
      data: [35, 2499].map(id => ({ id })),
    })
    await user.click(button("Id"))
    await screen.findByRole("dialog")
    const field = (end: string) =>
      screen.getByLabelText<HTMLInputElement>(`Id ${end} value`).value
    expect([field("minimum"), field("maximum")]).toEqual(["0", "2500"])
  })

  it("reaches a top end that is not a whole step away", async () => {
    const { user, filters } = setup({ slider: { min: 0, max: 95, step: 10 } }, [
      { id: "price", value: [0, 80] },
    ])
    await user.click(opener())
    ;(await screen.findAllByRole("slider"))[1]!.focus()
    await user.keyboard("{ArrowRight}{ArrowRight}")
    expect(filters.value).toEqual([{ id: "price", value: [0, 95] }])
  })
})

describe.each([
  ["Price", { slider: {} }, [5, 50]],
  ["Day", { date: {} }, day],
] as const)("the clear icon of the %s button", (title, piece, value) => {
  it.each(["{Enter}", " "])("clears on %j without opening", async key => {
    const id = title.toLowerCase()
    const { user, filters } = setup(piece, [{ id, value }])
    button(`Clear ${title} filter`).focus()
    await user.keyboard(key)
    await waitFor(() => expect(filters.value).toEqual([]))
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(document.activeElement).toBe(button(title))
  })
})

describe("date filter", () => {
  /** The button of a day in the calendar that is open. */
  const dayButton = (date: number) =>
    waitFor(() => {
      const found = document.querySelector<HTMLElement>(
        `[role=button][data-value="2026-07-${String(date).padStart(2, "0")}"]:not([data-outside-month])`,
      )
      expect(found).not.toBeNull()
      return found!
    })
  const choice = async (name: string) =>
    within(await screen.findByRole("group", { name: "Day choices" })).getByRole(
      "button",
      { name },
    )
  const selected = () =>
    [...document.querySelectorAll("[role=button][data-value][data-selected]")]
      .filter(el => !el.hasAttribute("data-outside-month"))
      .map(el => Number(el.getAttribute("data-value")!.slice(-2)))

  it("picks one day as local midnight, and the same day turns it off", async () => {
    const { user, filters, shown } = setup({ date: {} }, [
      { id: "day", value: day },
    ])
    expect(button(/^Day|July/).textContent).toContain("July 10, 2026")
    expect(shown()).toBe("dated")
    await user.click(opener())
    await user.click(await dayButton(15))
    expect(filters.value).toEqual([{ id: "day", value: at(15) }])
    expect(shown()).toBe("later")
    expect(selected()).toEqual([15])
    await user.click(await dayButton(15))
    expect(filters.value).toEqual([])
    expect(selected()).toEqual([])
  })

  it("picks a range: one day at once, then up to the second", async () => {
    const { user, filters, shown } = setup({ date: { multiple: true } }, [
      { id: "day", value: [day, day] },
    ])
    await user.click(opener())
    await user.click(await dayButton(9))
    expect(filters.value).toEqual([{ id: "day", value: [at(9), at(9)] }])
    await user.click(await dayButton(12))
    expect(filters.value).toEqual([{ id: "day", value: [at(9), at(12)] }])
    expect(selected()).toEqual([9, 10, 11, 12])
    expect(shown()).toBe("dated")
    expect(screen.getByText(/July 9, 2026 - July 12, 2026/)).toBeTruthy()
    // The next pick starts over.
    await user.click(await dayButton(14))
    expect(filters.value).toEqual([{ id: "day", value: [at(14), at(14)] }])
    await user.click(await dayButton(20))
    expect(filters.value).toEqual([{ id: "day", value: [at(14), at(20)] }])
    expect(shown()).toBe("later")
  })

  it("a range put in backwards comes out in order", async () => {
    const { user, filters } = setup({ date: { multiple: true } }, [
      { id: "day", value: [day, day] },
    ])
    await user.click(opener())
    await user.click(await dayButton(20))
    await user.click(await dayButton(9))
    expect(filters.value).toEqual([{ id: "day", value: [at(9), at(20)] }])
    expect(selected()).toHaveLength(12)
  })

  it("draws a choice that is given twice once", async () => {
    const { user } = setup({ date: { options: [...choices, choices[0]!] } })
    await user.click(opener())
    const group = await screen.findByRole("group", { name: "Day choices" })
    expect(within(group).getAllByRole("button")).toHaveLength(2)
  })

  it("the open calendar follows a filter set and cleared elsewhere", async () => {
    const { user, filters } = setup({ date: { multiple: true } }, [
      { id: "day", value: [day, day] },
    ])
    await user.click(opener())
    await dayButton(10)
    filters.value = [{ id: "day", value: [at(3), at(5)] }]
    await waitFor(() => expect(selected()).toEqual([3, 4, 5]))
    filters.value = []
    await waitFor(() => expect(selected()).toEqual([]))
    filters.value = [{ id: "day", value: [at(3), at(5)] }]
    await waitFor(() => expect(selected()).toEqual([3, 4, 5]))
  })

  it("choices add up, next to the dates", async () => {
    const { user, filters, shown } = setup(
      { date: { multiple: true, options: choices } },
      [{ id: "day", value: [day, day] }],
    )
    await user.click(opener())
    await user.click(await choice("To be announced"))
    expect(shown()).toBe("dated,tba")
    await user.click(await choice("No date set"))
    expect(shown()).toBe("dated,tba,none")
    expect(filters.value).toEqual([
      { id: "day", value: [day, day, "tba", "empty"] },
    ])
    expect((await choice("No date set")).getAttribute("aria-pressed")).toBe(
      "true",
    )
    // The days change, and the choices stay.
    await user.click(await dayButton(15))
    expect(shown()).toBe("later,tba,none")
    await user.click(await choice("To be announced"))
    expect(shown()).toBe("later,none")
  })

  it("without `multiple`, a choice replaces the day and turns off again", async () => {
    const { user, shown } = setup({ date: { options: choices } }, [
      { id: "day", value: day },
    ])
    await user.click(opener())
    await user.click(await choice("No date set"))
    expect(shown()).toBe("none")
    await user.click(await choice("No date set"))
    expect(shown()).toBe("dated,later,tba,none")
  })

  it("jumps to a month and a year", async () => {
    const { user } = setup({ date: {} }, [{ id: "day", value: day }])
    await user.click(opener())
    await dayButton(10)
    const pick = async (name: string, option: string) => {
      ;(await screen.findByRole("combobox", { name })).focus()
      await user.keyboard("{Enter}")
      await user.click(await screen.findByRole("option", { name: option }))
      expect(screen.queryByRole("dialog")).toBeTruthy()
    }
    await pick("Year", "2019")
    await pick("Month", "Feb")
    await waitFor(() =>
      expect(document.querySelector('[data-value="2019-02-14"]')).toBeTruthy(),
    )
  })

  it("takes your own button in the trigger snippet", async () => {
    const { user } = setup({ date: {}, ownTrigger: true })
    await user.click(button("When"))
    expect(await screen.findByRole("dialog")).toBeTruthy()
  })

  it.each([
    ["menu", undefined, "Filter by date"],
    ["menu", false, "Filter by date"],
    ["actions", undefined, "Column Actions"],
  ] as const)(
    "in the header %s, `multiple`: %s",
    async (inHeader, multiple, name) => {
      const several = multiple !== false
      const { user, filters } = setup({ date: { multiple }, inHeader }, [
        { id: "day", value: several ? [day, day] : [day] },
      ])
      await user.click(button(name))
      expect(
        screen.getByText(several ? "Date Range Filter" : "Date Filter"),
      ).toBeTruthy()
      await user.click(await dayButton(15))
      expect(filters.value).toEqual([
        { id: "day", value: several ? [at(15), at(15)] : [at(15)] },
      ])
      await user.click(button("Clear Day filter"))
      expect(filters.value).toEqual([])
    },
  )
})

it("warns about a column that is not there", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
  setup({ slider: { accessorKey: "nope" }, date: { accessorKey: "nope" } })
  await waitFor(() =>
    expect(
      warn.mock.calls.filter(([text]) => String(text).includes('"nope"')),
    ).toHaveLength(2),
  )
  warn.mockRestore()
})

it.each([
  ["price", { slider: {} }, [40, 60]],
  ["day", { date: {} }, [day + 4 * DAY, day + 6 * DAY]],
])("%s filters in a header before its menu opens", async (id, piece, value) => {
  const { shown } = setup({ ...piece, inHeader: "menu" }, [{ id, value }])
  await waitFor(() => expect(shown()).toBe("later"))
})
