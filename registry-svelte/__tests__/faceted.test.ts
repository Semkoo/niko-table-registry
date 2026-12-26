import { render, screen, waitFor } from "@testing-library/svelte"
import userEvent, { type UserEvent } from "@testing-library/user-event"
import { tick, type ComponentProps } from "svelte"
import { describe, expect, it, vi } from "vitest"
import {
  FILTER_OPERATORS,
  FILTER_VARIANTS,
} from "#lib/components/niko-table/lib/constants.js"
import type {
  DataTableColumns,
  DataTableInstance,
} from "#lib/components/niko-table/types.js"
import Faceted, { type Product } from "./fixtures/Faceted.svelte"
import { expectNamedList } from "./helpers"

const products: Product[] = [
  ["apple", "phone"],
  ["apple", "laptop"],
  ["sony", "phone"],
  ["sony", "tv"],
  ["lg", "tv"],
].map(([brand, kind], i) => ({ id: `${i}`, brand: brand!, kind: kind! }))
const columns: DataTableColumns<Product> = [
  { accessorKey: "brand", header: "Brand" },
  { accessorKey: "kind", header: "Kind" },
]

let table: DataTableInstance<Product>
type Props = ComponentProps<typeof Faceted>
const mount = (
  filter: Props["filter"] = {},
  root: Partial<Props["root"]> = {},
) =>
  render(Faceted, {
    root: { data: products, columns, ...root },
    filter,
    onTable: from => (table = from),
  })
/** The filter button, not the clear icon inside it. */
const button = () => screen.getAllByRole("button", { name: /Brand/ })[0]!
const open = async (user: UserEvent) => {
  await user.click(button())
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByPlaceholderText("Brand")),
  )
}
/** "Apple 2" for each option. */
const options = () =>
  screen
    .queryAllByRole("option")
    .map(option => option.textContent!.trim().replace(/(\D)\s*(\d+)$/, "$1 $2"))
const option = (name: RegExp) => screen.getByRole("option", { name })
const highlighted = () =>
  document.querySelector("[role=option][data-selected]")?.textContent?.trim()
const shownBrands = () => table.getRowModel().rows.map(r => r.original.brand)

describe("the faceted filter's options", () => {
  it("come from the rows, with counts", async () => {
    mount()
    await open(userEvent.setup())
    expect(options()).toEqual(["Apple 2", "Lg 1", "Sony 2"])
  })

  it("follow other filters and the search, not their own", async () => {
    const user = userEvent.setup()
    mount({ multiple: true })
    await open(user)
    await user.click(option(/Apple/))
    expect(options().slice(0, 3)).toEqual(["Apple 2", "Lg 1", "Sony 2"])
    table.setColumnFilters(filters => [...filters, { id: "kind", value: "tv" }])
    await tick()
    expect(options().slice(0, 3)).toEqual(["Apple 0", "Lg 1", "Sony 1"])
    table.setColumnFilters([])
    table.setGlobalFilter("phone")
    await tick()
    expect(options()).toEqual(["Apple 1", "Lg 0", "Sony 1"])
  })

  it("keep a selected value that another filter leaves no rows for", async () => {
    mount()
    table.setColumnFilters([
      { id: "brand", value: ["apple"] },
      { id: "kind", value: "tv" },
    ])
    await open(userEvent.setup())
    expect(options().slice(0, 3)).toEqual(["Apple 0", "Lg 1", "Sony 1"])
  })

  it.each([
    [{ options: [{ value: "sony", label: "Sony Inc" }] }, ["Sony Inc 2"]],
    [{ showCounts: false }, ["Apple", "Lg", "Sony"]],
    [{ options: [{ value: "sony", label: "S", count: 90 }] }, ["S 90"]],
    [
      {
        options: [
          { value: "sony", label: "Once" },
          { value: "sony", label: "Twice" },
        ],
        value: ["sony"],
      },
      ["Once 2"],
    ],
  ])("follow the props %j", async (filter, expected) => {
    mount(filter)
    await open(userEvent.setup())
    expect(options()).toEqual(expected)
  })

  const brandOptions = [
    { value: "sony", label: "Sony Inc" },
    { value: "lg", label: "LG", count: 7 },
    { value: "nokia", label: "Nokia" },
  ]
  it.each([
    [
      { formatOptionLabel: (value: string) => `<${value}>` },
      ["<apple> 2", "<lg> 1", "<sony> 2"],
    ],
    [{ autoOptionsFormat: false }, ["apple 2", "lg 1", "sony 2"]],
    [{ options: brandOptions }, ["Sony Inc", "LG 7"]],
    [
      { options: brandOptions, mergeStrategy: "augment" as const },
      ["Sony Inc 2", "LG 1"],
    ],
    [
      { options: brandOptions, mergeStrategy: "replace" as const },
      ["Apple 2", "Lg 1", "Sony 2"],
    ],
    [
      { options: brandOptions, autoOptions: false },
      ["Sony Inc", "LG 7", "Nokia"],
    ],
  ])("follow the column's settings (%#)", async (meta, expected) => {
    mount(
      {},
      {
        columns: [
          {
            accessorKey: "brand",
            meta: { variant: FILTER_VARIANTS.SELECT, ...meta },
          },
        ],
      },
    )
    await open(userEvent.setup())
    expect(options()).toEqual(expected)
  })

  it("follow rows that arrive later", async () => {
    const { rerender } = mount({}, { data: [] })
    await open(userEvent.setup())
    expect(options()).toEqual([])
    await rerender({ root: { data: products, columns } })
    await waitFor(() => expect(options()).toHaveLength(3))
  })

  it("find a nested column by its accessorKey", async () => {
    const user = userEvent.setup()
    const nested = ["Oslo", "Rome", "Oslo"].map((city, i) => ({
      ...products[i]!,
      maker: { city },
    }))
    mount(
      { accessorKey: "maker.city", title: "Brand" },
      { data: nested, columns: [{ accessorKey: "maker.city" }] },
    )
    await open(user)
    expect(options()).toEqual(["Oslo 2", "Rome 1"])
    await user.click(option(/Rome/))
    expect(table.getRowModel().rows).toHaveLength(1)
  })
})

describe("picking", () => {
  it("tells a screen reader which list the search box drives", async () => {
    mount()
    await open(userEvent.setup())
    expectNamedList(screen.getByPlaceholderText("Brand"), "Brand")
  })

  it("one value filters and closes the list", async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    mount({ onValueChange })
    await open(user)
    expect(screen.queryByText("Select one or more.")).toBeNull()
    await user.click(option(/Sony/))
    await waitFor(() =>
      expect(screen.queryByPlaceholderText("Brand")).toBeNull(),
    )
    expect(shownBrands()).toEqual(["sony", "sony"])
    expect(button().textContent).toContain("Sony")
    expect(table.getColumn("brand")!.getFilterValue()).toMatchObject({
      value: "sony",
      operator: FILTER_OPERATORS.EQ,
      variant: FILTER_VARIANTS.SELECT,
    })
    await open(user)
    expect(option(/Sony/).getAttribute("aria-selected")).toBe("true")
    await user.click(option(/Sony/))
    expect(shownBrands()).toHaveLength(5)
    expect(onValueChange.mock.calls).toEqual([[["sony"]], [undefined]])
  })

  it("several values keeps the list open", async () => {
    const user = userEvent.setup()
    mount({ multiple: true })
    await open(user)
    expect(screen.getByText("Select one or more.")).toBeTruthy()
    await user.click(option(/Sony/))
    await user.click(option(/Lg/))
    expect(shownBrands()).toEqual(["sony", "sony", "lg"])
    expect(table.getColumn("brand")!.getFilterValue()).toMatchObject({
      value: ["sony", "lg"],
      operator: FILTER_OPERATORS.IN,
      variant: FILTER_VARIANTS.MULTI_SELECT,
    })
    await user.click(option(/Apple/))
    expect(button().textContent).toContain("3 selected")
    await user.click(option(/Clear filters/))
    expect(shownBrands()).toHaveLength(5)
    expect(screen.queryByRole("option", { name: /Clear filters/ })).toBeNull()
  })

  it("starts again from a filter that is not a pick", async () => {
    const user = userEvent.setup()
    mount({ multiple: true })
    table.getColumn("brand")!.setFilterValue({
      id: "brand",
      value: ["apple"],
      operator: FILTER_OPERATORS.NOT_IN,
      variant: FILTER_VARIANTS.MULTI_SELECT,
    })
    await open(user)
    expect(option(/Apple/).getAttribute("aria-selected")).toBe("false")
    await user.click(option(/Sony/))
    expect(table.getColumn("brand")!.getFilterValue()).toMatchObject({
      value: ["sony"],
      operator: FILTER_OPERATORS.IN,
    })
  })

  it.each(["{Enter}", " "])(
    "clears from the button with the key %j, and keeps focus",
    async key => {
      const user = userEvent.setup()
      mount()
      table.getColumn("brand")!.setFilterValue(["sony"])
      const clear = await screen.findByRole("button", {
        name: "Clear Brand filter",
      })
      clear.focus()
      await user.keyboard(key)
      expect(shownBrands()).toHaveLength(5)
      expect(document.activeElement).toBe(button())
      expect(screen.queryByPlaceholderText("Brand")).toBeNull()
    },
  )

  it("clears from the button with a click, and does not open", async () => {
    mount()
    table.getColumn("brand")!.setFilterValue(["sony"])
    await userEvent.click(
      await screen.findByRole("button", { name: "Clear Brand filter" }),
    )
    expect(shownBrands()).toHaveLength(5)
    expect(screen.queryByPlaceholderText("Brand")).toBeNull()
  })

  it("searches the labels, not the hidden values, and keeps the order", async () => {
    const user = userEvent.setup()
    mount({
      options: [
        { value: "apple", label: "One" },
        { value: "sony", label: "Two" },
        { value: "lg", label: "Théo" },
      ],
      showCounts: false,
    })
    await open(user)
    const box = screen.getByPlaceholderText("Brand")
    await user.type(box, "apple")
    expect(options()).toEqual([])
    await user.clear(box)
    await user.type(box, "the")
    expect(options()).toEqual(["Théo"])
    await user.keyboard("{Enter}")
    expect(shownBrands()).toEqual(["lg"])
    await open(user)
    expect(options().slice(0, 3)).toEqual(["One", "Two", "Théo"])
  })

  it("keeps the highlighted choice when a server answers", async () => {
    const user = userEvent.setup()
    // The same choices, in new objects.
    const filter = () => ({
      multiple: true,
      options: ["apple", "lg", "sony"].map(value => ({ label: value, value })),
    })
    const { rerender } = mount(filter())
    await open(user)
    await user.keyboard("{ArrowDown}")
    expect(highlighted()).toContain("lg")
    await rerender({
      filter: filter(),
      root: { data: [...products], columns: [...columns] },
    })
    await tick()
    await tick()
    expect(highlighted()).toContain("lg")
  })
})

it("takes a trigger of your own", async () => {
  render(Faceted, {
    root: { data: products, columns },
    filter: { title: "Maker" },
    ownTrigger: true,
  })
  await userEvent.click(screen.getByRole("button", { name: "Mine" }))
  expect(await screen.findByPlaceholderText("Maker")).toBeTruthy()
})

it("shows nothing for a column that is not there", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
  const { container } = mount({ accessorKey: "nope" })
  expect(container.querySelector("button")).toBeNull()
  expect(warn.mock.calls.join()).toContain('"nope" not found')
  vi.restoreAllMocks()
})

for (const multiple of [false, true])
  it(`offers every option when the server filters (multiple: ${multiple})`, async () => {
    mount(
      {
        multiple,
        options: [
          { label: "Here", value: "apple", count: 10 },
          { label: "On another page", value: "nokia", count: 5 },
        ],
      },
      { config: { manualFiltering: true } },
    )
    await open(userEvent.setup())
    expect(options()).toEqual(["Here 10", "On another page 5"])
  })
