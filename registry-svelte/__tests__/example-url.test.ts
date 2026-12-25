import { fireEvent, render, screen } from "@testing-library/svelte"
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import AdvancedUrlTable from "../../src/registry/svelte/examples/niko-table/advanced-url-table.svelte"
import DrizzleOrmUrl from "../../src/registry/svelte/examples/niko-table/drizzle-orm-url.svelte"
import ServerSideUrlTable from "../../src/registry/svelte/examples/niko-table/server-side-url-table.svelte"
import { columnIds } from "../../src/registry/svelte/examples/niko-table/shared/products"
import {
  readUrlTableState,
  type useUrlTableState,
} from "../../src/registry/svelte/examples/niko-table/shared/use-url-table-state.svelte"
import UrlState from "./fixtures/UrlState.svelte"
import { cellsOf, firstCells } from "./helpers"
import { startServer } from "./server"

beforeEach(() => {
  vi.useFakeTimers()
  history.replaceState(null, "", "/")
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const params = () => new URLSearchParams(location.search)
const settled = () => vi.advanceTimersByTimeAsync(1500)
/** As the back and forward buttons do. */
function goTo(address: string) {
  history.replaceState(null, "", address)
  dispatchEvent(new PopStateEvent("popstate"))
}

type State = ReturnType<typeof useUrlTableState>

/** The state for an address, as the table gets it. */
function open(
  search = "",
  options: {
    mode?: "push" | "replace"
    prefix?: string
    setLater?: (state: State) => void
  } = {},
) {
  history.replaceState(null, "", `/${search}`)
  let state!: State
  const view = render(UrlState, {
    ...options,
    onState: next => (state = next),
  })
  return { state, ...view }
}
const link = (values: Record<string, unknown>) =>
  `?${new URLSearchParams(
    Object.entries(values).map(([name, value]) => [
      name,
      typeof value === "string" ? value : JSON.stringify(value),
    ]),
  )}`
const valuesOf = (state: State) =>
  Object.values(state).map(part => part.current as unknown)
const AS_IT_STARTS = [
  { pageIndex: 0, pageSize: 10 },
  [],
  [],
  "",
  {},
  { start: [], end: [] },
]

const HOSTILE: [string, string][] = [
  ["broken text", link({ sort: "[{", filters: "null", cols: "1", pin: "" })],
  [
    "other shapes",
    link({
      page: "-1",
      perPage: "7",
      sort: { id: "price" },
      filters: [3, null, { id: "price" }, { id: "price", value: { a: 1 } }],
      global: { filters: "all" },
      cols: { price: "no" },
      pin: { start: "name" },
    }),
  ],
  [
    "columns there are not",
    link({
      page: "9".repeat(30),
      sort: [{ id: "__proto__", desc: true }],
      filters: [{ id: "password", value: "x" }],
      global: { filters: [{ id: "x", operator: "eq", value: 1 }] },
      cols: { password: false },
      pin: { start: ["password"] },
    }),
  ],
]

describe("useUrlTableState", () => {
  it("reads a shared link", () => {
    const rule = { id: "brand", operator: "in", value: ["apple"] }
    const search = link({
      page: 2,
      perPage: 25,
      sort: [{ id: "price", desc: true }],
      filters: [
        { id: "price", value: [100, null] },
        { id: "brand", value: rule },
      ],
      search: "pro",
      cols: { stock: false },
      pin: { start: ["name"], end: [] },
    })
    const { state } = open(search)
    expect(state.pagination.current).toEqual({ pageIndex: 2, pageSize: 25 })
    expect(state.sorting.current).toEqual([{ id: "price", desc: true }])
    expect(state.columnFilters.current).toMatchObject([
      { id: "price", value: [100, null] },
      { id: "brand", value: rule },
    ])
    expect(state.globalFilter.current).toBe("pro")
    expect(state.columnVisibility.current).toEqual({ stock: false })
    expect(state.columnPinning.current).toEqual({ start: ["name"], end: [] })
    // And the same on a server, without a component.
    expect(Object.values(readUrlTableState(search, columnIds))).toEqual(
      valuesOf(state),
    )
  })

  it.each(HOSTILE)("starts as usual for %s", (_, search) => {
    expect(valuesOf(open(search).state)).toEqual(AS_IT_STARTS)
  })

  it("takes each column once, and no ids of a link", () => {
    const rule = {
      id: "name",
      operator: "ilike",
      value: "a",
      variant: "evil",
      filterId: "same",
      more: { than: "asked" },
    }
    const { state } = open(
      link({
        sort: [
          { id: "price", desc: true },
          { id: "price", desc: false },
        ],
        filters: [
          { id: "name", value: rule },
          { id: "name", value: rule },
          { id: "brand", value: rule },
        ],
        global: { filters: [rule, rule], joinOperator: "xor", more: 1 },
        pin: { start: ["name", "name"], end: ["name", "price"] },
      }),
    )
    expect(state.sorting.current).toEqual([{ id: "price", desc: true }])
    expect(state.columnFilters.current.map(({ id }) => id)).toEqual(["name"])
    expect(state.columnFilters.current[0]!.value).not.toHaveProperty("more")
    expect(state.columnFilters.current[0]!.value).not.toHaveProperty("variant")
    const { filters, ...rest } = state.globalFilter.current as {
      filters: { filterId: string }[]
    }
    expect(rest).toEqual({ joinOperator: "mixed" })
    const ids = filters.map(({ filterId }) => filterId)
    expect(new Set(ids).size).toBe(2)
    expect(ids).not.toContain("same")
    expect(state.columnPinning.current).toEqual({
      start: ["name"],
      end: ["price"],
    })
  })

  it("writes what changed, and leaves other params alone", async () => {
    const { state } = open("?tab=all&page=3&tag=a&tag=b#top")
    state.sorting.current = [{ id: "price", desc: true }]
    await settled()
    // Other rows: the page starts again.
    expect([...params().keys()]).toEqual(["tab", "tag", "tag", "sort"])
    expect(location.hash).toBe("#top")
    state.sorting.current = []
    await settled()
    expect(location.search).toBe("?tab=all&tag=a&tag=b")
  })

  it("keeps the page when a filter is set to what it was", () => {
    const { state } = open(link({ page: 3, search: "pro" }))
    state.globalFilter.current = "pro"
    state.columnFilters.current = []
    expect(state.pagination.current.pageIndex).toBe(3)
  })

  it("keeps the search text next to rules with an or", async () => {
    const { state } = open()
    const filters = [
      { id: "brand", operator: "eq", value: "apple", filterId: "a" },
      {
        id: "brand",
        operator: "eq",
        value: "nike",
        filterId: "b",
        joinOperator: "or",
      },
    ]
    state.globalFilter.current = { filters, joinOperator: "or", search: "pro" }
    await settled()
    expect(params().get("search")).toBe("pro")
    expect(params().get("global")).not.toContain("filterId")
    const again = open(location.search)
    expect(again.state.globalFilter.current).toMatchObject({
      search: "pro",
      joinOperator: "or",
      filters: filters.map(({ filterId: _, ...rule }) => rule),
    })
  })

  it("gives back the value itself, so an open filter keeps its ids", () => {
    const { state } = open()
    const value = [
      { id: "brand", value: { id: "brand", operator: "eq", filterId: "a" } },
    ]
    state.columnFilters.current = value
    state.pagination.current = { pageIndex: 1, pageSize: 10 }
    expect(state.columnFilters.current).toBe(value)
  })

  it("follows the back button", async () => {
    const { state } = open("", { mode: "push" })
    const steps = history.length
    state.pagination.current = { pageIndex: 1, pageSize: 10 }
    await settled()
    expect(history.length).toBe(steps + 1)
    goTo("/")
    expect(state.pagination.current.pageIndex).toBe(0)
    await settled()
    expect(location.search).toBe("")
  })

  it("does not write what was on its way after the back button", async () => {
    const { state } = open()
    state.globalFilter.current = "late"
    goTo("/?search=back")
    await settled()
    expect(params().get("search")).toBe("back")
    expect(state.globalFilter.current).toBe("back")
  })

  it("adds one step for a word that is typed slowly", async () => {
    const { state } = open("", { mode: "push" })
    const steps = history.length
    for (const text of ["p", "pr", "pro"]) {
      state.globalFilter.current = text
      await vi.advanceTimersByTimeAsync(400)
    }
    expect(params().get("search")).toBe("pro")
    expect(history.length).toBe(steps + 1)
    await settled()
    state.pagination.current = { pageIndex: 1, pageSize: 10 }
    await settled()
    expect(history.length).toBe(steps + 2)
  })

  it("writes a burst once, and nothing after it is gone", async () => {
    const { state, unmount } = open()
    const write = vi.spyOn(history, "replaceState")
    const stop = vi.spyOn(window, "removeEventListener")
    const steps = history.length
    for (const text of ["p", "pr", "pro"]) state.globalFilter.current = text
    await settled()
    expect(write).toHaveBeenCalledOnce()
    expect(history.length).toBe(steps)
    state.globalFilter.current = "late"
    unmount()
    await settled()
    expect(params().get("search")).toBe("pro")
    expect(stop).toHaveBeenCalledWith("popstate", expect.anything())
  })

  it("keeps what is being typed when a link jumps on the page", async () => {
    const { state } = open("?page=1")
    state.globalFilter.current = "pro"
    goTo("/?page=1#use-it")
    expect(state.globalFilter.current).toBe("pro")
    await settled()
    expect(location.search + location.hash).toBe("?search=pro#use-it")
  })

  it("can be set in an effect, which then does not wait for it", async () => {
    const runs = vi.fn((state: State) => {
      state.sorting.current = [{ id: "price", desc: true }]
    })
    const { state } = open("?search=pro", { setLater: runs })
    await settled()
    state.globalFilter.current = "iphone"
    await settled()
    expect(runs).toHaveBeenCalledOnce()
    expect([...params().keys()]).toEqual(["search", "sort"])
  })

  it("keeps two tables on a page apart", async () => {
    const people = open("?search=ann&orders-search=mug")
    let orders!: State
    render(UrlState, { prefix: "orders-", onState: next => (orders = next) })
    expect(people.state.globalFilter.current).toBe("ann")
    expect(orders.globalFilter.current).toBe("mug")

    people.state.sorting.current = [{ id: "price", desc: true }]
    await settled()
    orders.pagination.current = { pageIndex: 4, pageSize: 10 }
    await settled()
    people.state.globalFilter.current = ""
    await settled()
    expect(Object.fromEntries(params())).toEqual({
      "orders-search": "mug",
      "orders-page": "4",
      sort: '[{"id":"price","desc":true}]',
    })
  })
})

describe.each([
  ["advanced-url-table", AdvancedUrlTable],
  ["server-side-url-table", ServerSideUrlTable],
  ["drizzle-orm-url", DrizzleOrmUrl],
])("%s", (name, Table) => {
  const searchBox = () =>
    screen.getByLabelText<HTMLInputElement>("Search table")

  it("opens a link on its page, with its sort and filter", async () => {
    history.replaceState(
      null,
      "",
      link({
        page: 1,
        sort: [{ id: "price", desc: false }],
        filters: [{ id: "price", value: [100, 3000] }],
      }),
    )
    const { container } = render(Table)
    await settled()
    expect(firstCells(container).length).toBeGreaterThan(0)
    expect(params().get("page")).toBe("1")
    const prices = cellsOf(container, "price").map(text =>
      Number(text!.slice(1)),
    )
    expect(prices[0]).toBeGreaterThanOrEqual(100)
    expect(prices).toEqual([...prices].sort((a, b) => a - b))
  })

  it("goes to the last page when the link's page is gone", async () => {
    history.replaceState(null, "", "?page=99999")
    const { container } = render(Table)
    await settled()
    await settled()
    expect(firstCells(container).length).toBeGreaterThan(0)
    expect(Number(params().get("page"))).toBeLessThan(200)
  })

  it("follows the back button, also in the search box", async () => {
    history.replaceState(null, "", "?search=macbook")
    const { container } = render(Table)
    await settled()
    expect(searchBox().value).toBe("macbook")
    const before = firstCells(container)
    await fireEvent.input(searchBox(), { target: { value: "iphone" } })
    await settled()
    expect(params().get("search")).toBe("iphone")
    expect(firstCells(container)).not.toEqual(before)
    goTo("?search=macbook")
    await settled()
    expect(searchBox().value).toBe("macbook")
    expect(firstCells(container)).toEqual(before)
  })

  it.each([
    ...HOSTILE,
    [
      "values that do not fit their column",
      link({
        sort: [
          { id: "price", desc: true },
          { id: "price", desc: true },
        ],
        filters: [
          { id: "price", value: ["abc", {}] },
          { id: "releaseDate", value: [8.64e18, "never"] },
          { id: "brand", value: [null, null] },
          { id: "inStock", value: "maybe" },
        ],
        pin: { start: ["name", "name"], end: ["name"] },
      }),
    ],
    [
      "rules that do not fit their column",
      link({
        filters: ["name", "price", "releaseDate", "brand", "inStock"].map(
          (id, i) => ({
            id,
            value: {
              id,
              operator: ["between", "ilike", "eq", "gt", "in"][i],
              variant: ["date", "text", "date", "dateRange", "range"][i],
              value: [[null, "x"], "%", "never", [1, 2, 3], true][i],
              filterId: "same",
            },
          }),
        ),
        global: {
          joinOperator: "or",
          filters: [
            { id: "name", operator: "eq", value: true, filterId: "same" },
            { id: "price", operator: "in", value: "x", filterId: "same" },
            {
              id: "brand",
              operator: "in",
              variant: "multiSelect",
              value: ["apple", "apple"],
            },
          ],
        },
      }),
    ],
  ])("opens, and its menus too, for %s", async (_, search) => {
    history.replaceState(null, "", search)
    const said = vi.spyOn(console, "error")
    const warned = vi.spyOn(console, "warn")
    render(Table)
    await settled()
    for (const title of [/^Sort( \d)?$/, /^Filter( \d)?$/]) {
      await fireEvent.click(screen.getByRole("button", { name: title }))
      await settled()
      expect(screen.getByRole("dialog")).toBeTruthy()
      await fireEvent.keyDown(document.activeElement!, { key: "Escape" })
      await settled()
    }
    expect(said).not.toHaveBeenCalled()
    expect(warned).not.toHaveBeenCalled()
  })

  if (name === "advanced-url-table") {
    it("keeps the filter mode in the address, and its filters apart", async () => {
      history.replaceState(
        null,
        "",
        link({ filters: [{ id: "name", value: "pro" }] }),
      )
      render(Table)
      await settled()
      const inline = screen.getByRole("button", { name: /inline filters/i })
      await fireEvent.click(inline)
      await settled()
      expect(inline.getAttribute("aria-pressed")).toBe("true")
      expect(location.search).toBe("?mode=inline")
    })
  }
})

describe("from a server", () => {
  let server: Awaited<ReturnType<typeof startServer>>
  beforeAll(async () => {
    server = await startServer()
  }, 60_000)
  afterAll(() => server.close())
  // `hydrated` waits for real.
  beforeEach(() => void vi.useRealTimers())

  it("has the rows of a link when it knows the address", async () => {
    const { html, after } = await server.hydrated(
      "./fixtures/UrlTable.svelte",
      {
        search: link({
          sort: [{ id: "price", desc: true }],
          filters: [{ id: "category", value: ["electronics"] }],
          global: {
            filters: [
              { id: "brand", operator: "eq", value: "apple" },
              {
                id: "brand",
                operator: "eq",
                value: "samsung",
                joinOperator: "or",
              },
            ],
          },
          cols: { stock: false },
        }),
      },
    )
    for (const text of [html, after]) {
      const page = document.createElement("div")
      page.innerHTML = text
      expect(firstCells(page)).toEqual([
        "MacBook Pro 16",
        "Galaxy Book3",
        "Galaxy S24 Ultra",
        "iPhone 15 Pro",
      ])
      expect(cellsOf(page, "stock")).toEqual([])
    }
  }, 60_000)

  it.each(["advanced-url-table", "server-side-url-table", "drizzle-orm-url"])(
    "%s is the same page in the browser, before it reads the address",
    async name => {
      const path = `../../src/registry/svelte/examples/niko-table/${name}.svelte`
      const { html } = await server.hydrated(path)
      expect(html).toContain("Search products...")
    },
    60_000,
  )
})
