import { createSSRApp, defineComponent, h, nextTick } from "vue"
import { renderToString } from "vue/server-renderer"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/vue"
import AdvancedUrlTable from "../../src/registry/vue/examples/niko-table/advanced-url-table.vue"
import ServerSideUrlTable from "../../src/registry/vue/examples/niko-table/server-side-url-table.vue"
import { columnIds } from "../../src/registry/vue/examples/niko-table/shared/products"
import { useUrlQuery } from "../../src/registry/vue/examples/niko-table/shared/use-url-query"
import { useUrlTableState } from "../../src/registry/vue/examples/niko-table/shared/use-url-table-state"
import { firstCells } from "./helpers"

beforeEach(() => {
  vi.useFakeTimers()
  history.replaceState(null, "", "/")
})
afterEach(() => void vi.useRealTimers())

const params = () => new URLSearchParams(location.search)
const settled = () => vi.advanceTimersByTimeAsync(1500)

/** The state for an address, as the table gets it. */
function open(search = "", mode?: "push" | "replace") {
  history.replaceState(null, "", `/${search}`)
  let state!: ReturnType<typeof useUrlTableState>
  const view = render(
    defineComponent({
      setup() {
        state = useUrlTableState(useUrlQuery(mode), columnIds)
        return () => null
      },
    }),
  )
  return { state, ...view }
}
const link = (values: Record<string, unknown>) =>
  `?${new URLSearchParams(
    Object.entries(values).map(([name, value]) => [
      name,
      typeof value === "string" ? value : JSON.stringify(value),
    ]),
  )}`

describe("useUrlTableState", () => {
  it("reads a shared link", () => {
    const rule = { id: "brand", operator: "in", value: ["apple"] }
    const { state } = open(
      link({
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
      }),
    )
    expect(state.pagination.value).toEqual({ pageIndex: 2, pageSize: 25 })
    expect(state.sorting.value).toEqual([{ id: "price", desc: true }])
    expect(state.columnFilters.value).toMatchObject([
      { id: "price", value: [100, null] },
      { id: "brand", value: rule },
    ])
    expect(state.globalFilter.value).toBe("pro")
    expect(state.columnVisibility.value).toEqual({ stock: false })
    expect(state.columnPinning.value).toEqual({ start: ["name"], end: [] })
  })

  it.each([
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
  ])("starts as usual for %s", (_, search) => {
    const { state } = open(search)
    expect(Object.values(state).map(part => part.value)).toEqual([
      { pageIndex: 0, pageSize: 10 },
      [],
      [],
      "",
      {},
      { start: [], end: [] },
    ])
  })

  it("writes what changed, and leaves other params alone", async () => {
    const { state } = open("?tab=all&page=3#top")
    state.sorting.value = [{ id: "price", desc: true }]
    await settled()
    // Other rows: the page starts again.
    expect([...params().keys()]).toEqual(["tab", "sort"])
    expect(location.hash).toBe("#top")
    state.sorting.value = []
    await settled()
    expect(location.search).toBe("?tab=all")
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
    state.globalFilter.value = {
      filters,
      joinOperator: "or",
      search: "pro",
    } as never
    await settled()
    expect(params().get("search")).toBe("pro")
    expect(params().get("global")).not.toContain("filterId")
    const again = open(location.search)
    expect(again.state.globalFilter.value).toMatchObject({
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
    state.columnFilters.value = value
    state.pagination.value = { pageIndex: 1, pageSize: 10 }
    expect(state.columnFilters.value).toEqual(value)
  })

  it("follows the back button", async () => {
    const { state } = open("", "push")
    const steps = history.length
    state.pagination.value = { pageIndex: 1, pageSize: 10 }
    await settled()
    expect(history.length).toBe(steps + 1)
    history.replaceState(null, "", "/")
    dispatchEvent(new PopStateEvent("popstate"))
    expect(state.pagination.value.pageIndex).toBe(0)
    await settled()
    expect(location.search).toBe("")
  })

  it("writes a burst once, and nothing after it is gone", async () => {
    const { state, unmount } = open()
    const write = vi.spyOn(history, "replaceState")
    for (const text of ["p", "pr", "pro"]) state.globalFilter.value = text
    await settled()
    expect(write).toHaveBeenCalledOnce()
    state.globalFilter.value = "late"
    await nextTick()
    unmount()
    await settled()
    expect(params().get("search")).toBe("pro")
  })
})

describe.each([
  ["advanced-url-table", AdvancedUrlTable],
  ["server-side-url-table", ServerSideUrlTable],
])("%s", (name, Table) => {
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
    const prices = [
      ...container.querySelectorAll("tbody tr td:nth-child(4)"),
    ].map(cell => Number(cell.textContent!.trim().slice(1)))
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

  it("is the same page from a server as before the link is read", async () => {
    history.replaceState(null, "", "?search=macbook")
    const warn = vi.spyOn(console, "warn")
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const div = document.createElement("div")
    div.innerHTML = await renderToString(
      createSSRApp({ render: () => h(Table) }),
    )
    document.body.append(div)
    const app = createSSRApp({ render: () => h(Table) })
    app.mount(div)
    await settled()
    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
    expect(div.querySelector("tbody")!.textContent).toContain("MacBook")
    expect(div.querySelector("tbody")!.textContent).not.toContain("iPhone")
    app.unmount()
    div.remove()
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
