import { ref } from "vue"
import { describe, expect, it, vi } from "vitest"
import { screen, waitFor } from "@testing-library/vue"
import userEvent from "@testing-library/user-event"
import DataTableFacetedFilter from "@/components/niko-table/components/DataTableFacetedFilter.vue"
import {
  FILTER_OPERATORS,
  FILTER_VARIANTS,
} from "@/components/niko-table/lib/constants"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Capture, expectNamedList, mountTemplate } from "./helpers"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import type { DataTableInstance } from "@/components/niko-table/types"

type Product = { id: string; brand: string; kind: string }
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
const Grab = {
  setup() {
    table = useDataTable<Product>().table
    return () => null
  },
}

const mountFilter = (attrs = "", setup: Record<string, unknown> = {}) =>
  mountTemplate(
    `<DataTableRoot :data="data" :columns="columns">
       <DataTableFacetedFilter accessor-key="brand" ${attrs} /><Grab />
     </DataTableRoot>`,
    () => ({ data: products, columns, ...setup }),
    { DataTableFacetedFilter, Grab, Capture },
  )
/** The filter button, not the clear icon inside it. */
const button = () => screen.getAllByRole("button", { name: /Brand/ })[0]!
const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(button())
  await screen.findByPlaceholderText("Brand")
}
/** "Apple 2" for each option. */
const options = () =>
  screen
    .queryAllByRole("option")
    .map(option => option.textContent!.trim().replace(/(\D)(\d+)$/, "$1 $2"))
const option = (name: RegExp) => screen.getByRole("option", { name })
const shownBrands = () => table.getRowModel().rows.map(r => r.original.brand)

describe("the faceted filter's options", () => {
  it("come from the rows, with counts", async () => {
    const user = userEvent.setup()
    mountFilter()
    await open(user)
    expect(options()).toEqual(["Apple 2", "Lg 1", "Sony 2"])
  })

  it("follow other filters and the search, not their own", async () => {
    const user = userEvent.setup()
    mountFilter("multiple")
    await open(user)
    await user.click(option(/Apple/))
    expect(options().slice(0, 3)).toEqual(["Apple 2", "Lg 1", "Sony 2"])
    table.setColumnFilters(filters => [...filters, { id: "kind", value: "tv" }])
    await waitFor(() =>
      expect(options().slice(0, 3)).toEqual(["Apple 0", "Lg 1", "Sony 1"]),
    )
    table.setColumnFilters([])
    table.setGlobalFilter("phone")
    await waitFor(() =>
      expect(options()).toEqual(["Apple 1", "Lg 0", "Sony 1"]),
    )
  })

  it("keep a selected value that another filter leaves no rows for", async () => {
    const user = userEvent.setup()
    mountFilter()
    table.setColumnFilters([
      { id: "brand", value: ["apple"] },
      { id: "kind", value: "tv" },
    ])
    await open(user)
    expect(options().slice(0, 3)).toEqual(["Apple 0", "Lg 1", "Sony 1"])
  })

  it.each([
    [`:options="[{ value: 'sony', label: 'Sony Inc' }]"`, ["Sony Inc 2"]],
    [`:show-counts="false"`, ["Apple", "Lg", "Sony"]],
    [`:options="[{ value: 'sony', label: 'S', count: 90 }]"`, ["S 90"]],
  ])("follow the prop %s", async (attrs, expected) => {
    const user = userEvent.setup()
    mountFilter(attrs)
    await open(user)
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
      ["<apple>2", "<lg>1", "<sony>2"],
    ],
    [{ autoOptionsFormat: false }, ["apple 2", "lg 1", "sony 2"]],
    [{ options: brandOptions }, ["Sony Inc", "LG 7"]],
    [
      { options: brandOptions, mergeStrategy: "augment" },
      ["Sony Inc 2", "LG 1"],
    ],
    [
      { options: brandOptions, mergeStrategy: "replace" },
      ["Apple 2", "Lg 1", "Sony 2"],
    ],
    [
      { options: brandOptions, autoOptions: false },
      ["Sony Inc", "LG 7", "Nokia"],
    ],
  ])("follow the column's settings (%#)", async (meta, expected) => {
    const user = userEvent.setup()
    mountFilter("", {
      columns: [
        {
          accessorKey: "brand",
          meta: { variant: FILTER_VARIANTS.SELECT, ...meta },
        },
      ],
    })
    await open(user)
    expect(options().map(text => text.replace("> ", ">"))).toEqual(expected)
  })

  it("follow rows that arrive later", async () => {
    const user = userEvent.setup()
    const data = ref<Product[]>([])
    mountFilter("", { data })
    await open(user)
    expect(options()).toEqual([])
    data.value = products
    await waitFor(() => expect(options()).toHaveLength(3))
  })
})

describe("picking", () => {
  it("tells a screen reader which list the search box drives", async () => {
    mountFilter()
    await open(userEvent.setup())
    expectNamedList(screen.getByPlaceholderText("Brand"))
  })

  it("one value filters and closes the list", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    mountFilter(`@value-change="onChange"`, { onChange })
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
    expect(onChange.mock.calls).toEqual([[["sony"]], [undefined]])
  })

  it("several values keeps the list open", async () => {
    const user = userEvent.setup()
    mountFilter("multiple")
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
    mountFilter("multiple")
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
      mountFilter()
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
})

it("takes a trigger of your own", async () => {
  const user = userEvent.setup()
  mountTemplate(
    `<DataTableRoot :data="data" :columns="columns">
       <DataTableFacetedFilter accessor-key="brand" title="Maker">
         <template #trigger><button>Mine</button></template>
       </DataTableFacetedFilter>
     </DataTableRoot>`,
    () => ({ data: products, columns }),
    { DataTableFacetedFilter },
  )
  await user.click(screen.getByRole("button", { name: "Mine" }))
  expect(await screen.findByPlaceholderText("Maker")).toBeTruthy()
})

it("shows nothing for a column that is not there", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
  vi.spyOn(console, "error").mockImplementation(() => {})
  const { container } = mountTemplate(
    `<DataTableRoot :data="data" :columns="columns">
       <DataTableFacetedFilter accessor-key="nope" />
     </DataTableRoot>`,
    () => ({ data: products, columns }),
    { DataTableFacetedFilter },
  )
  expect(container.querySelector("button")).toBeNull()
  expect(warn.mock.calls.join()).toContain('"nope" not found')
  vi.restoreAllMocks()
})
