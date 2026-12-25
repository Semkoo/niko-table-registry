import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/svelte"
import ServerSideTable from "../../src/registry/svelte/examples/niko-table/server-side-table.svelte"
import { fetchProducts as fetchFromSql } from "../../src/registry/svelte/examples/niko-table/shared/drizzle-server"
import { fetchProducts } from "../../src/registry/svelte/examples/niko-table/shared/mock-server"
import type {
  ProductPage,
  ProductQuery,
} from "../../src/registry/svelte/examples/niko-table/shared/products-api"
import type { useLatest } from "../../src/registry/svelte/examples/niko-table/shared/use-latest.svelte"
import Latest from "./fixtures/Latest.svelte"
import { firstCells } from "./helpers"

/** Set it, and the mock server has only so many rows left. */
let rowsLeft: number | undefined
vi.mock(
  "../../src/registry/svelte/examples/niko-table/shared/mock-server",
  async importOriginal => {
    const { fetchProducts } = await importOriginal<{
      fetchProducts: (
        query: ProductQuery,
        signal: AbortSignal,
      ) => Promise<ProductPage>
    }>()
    return {
      fetchProducts: async (query: ProductQuery, signal: AbortSignal) => {
        const page = await fetchProducts(query, signal)
        return rowsLeft === undefined ? page : { ...page, total: rowsLeft }
      },
    }
  },
)

beforeEach(() => {
  rowsLeft = undefined
  vi.useFakeTimers()
})
afterEach(() => void vi.useRealTimers())

describe("useLatest", () => {
  /** Mounts it with a loader whose answers the test gives, in any order. */
  function setup() {
    const asked: {
      input: string
      signal: AbortSignal
      answer: (text: string) => void
      fail: (reason: Error) => void
    }[] = []
    let state!: ReturnType<typeof useLatest<string, string>>
    const props = {
      // Does not look at the signal: many APIs cannot be stopped.
      load: (input: string, signal: AbortSignal) =>
        new Promise<string>((answer, fail) =>
          asked.push({ input, signal, answer, fail }),
        ),
      onState: (next: typeof state) => (state = next),
    }
    const { rerender, unmount } = render(Latest, { input: "a", ...props })
    const set = (input: string) => rerender({ input })
    const change = async (input: string) => {
      await set(input)
      await vi.advanceTimersByTimeAsync(1000)
    }
    return { set, asked, state, change, unmount }
  }

  it("never shows a late answer over a newer one", async () => {
    const { asked, state, change } = setup()
    await change("b")
    expect(asked.map(({ input }) => input)).toEqual(["a", "b"])
    expect(asked[0]!.signal.aborted).toBe(true)

    asked[1]!.answer("B")
    await vi.advanceTimersByTimeAsync(0)
    expect([state.data, state.isFetching]).toEqual(["B", false])

    asked[0]!.answer("A")
    await vi.advanceTimersByTimeAsync(0)
    expect(state.data).toBe("B")
  })

  it("does not show a late error, or stop the loading for it", async () => {
    const { asked, state, change } = setup()
    await change("b")
    asked[0]!.fail(new Error("late"))
    await vi.advanceTimersByTimeAsync(0)
    expect(state.error).toBeUndefined()
    expect(state.isFetching).toBe(true)
  })

  it("keeps the rows on an error, and takes it away on a retry", async () => {
    const { asked, state, change } = setup()
    asked[0]!.answer("A")
    await vi.advanceTimersByTimeAsync(0)
    await change("b")
    asked[1]!.fail(new Error("down"))
    await vi.advanceTimersByTimeAsync(0)
    expect([state.data, state.error]).toEqual(["A", "down"])

    state.retry()
    await vi.advanceTimersByTimeAsync(1000)
    asked[2]!.answer("B")
    await vi.advanceTimersByTimeAsync(0)
    expect([state.data, state.error]).toEqual(["B", undefined])
  })

  it("asks at once, then once for a burst of changes", async () => {
    const { set, asked } = setup()
    expect(asked).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1000)
    for (const value of ["b", "bc", "bcd"]) {
      await set(value)
      await vi.advanceTimersByTimeAsync(50)
    }
    await vi.advanceTimersByTimeAsync(1000)
    expect(asked.map(({ input }) => input)).toEqual(["a", "b", "bcd"])
  })

  it("stops the request when the table goes away", () => {
    const { asked, unmount } = setup()
    unmount()
    expect(asked[0]!.signal.aborted).toBe(true)
  })
})

const start: ProductQuery = {
  page: 0,
  pageSize: 10,
  sorting: [],
  search: "",
  columnFilters: [],
}
const rule = (id: string, operator: string, value: unknown) => ({
  id,
  value: { id, operator, value },
})
/** Both servers of the examples answer the same. */
const servers = {
  "the mock server": fetchProducts,
  "the Drizzle code": (query: ProductQuery, signal: AbortSignal) =>
    fetchFromSql({ ...query, timeZone: "UTC" }, signal),
}

describe.each(Object.entries(servers))("%s", (_, load) => {
  const ask = async (query: Partial<ProductQuery>) => {
    const answer = load({ ...start, ...query }, new AbortController().signal)
    await vi.advanceTimersByTimeAsync(500)
    return answer
  }

  it("sorts, searches and gives one page", async () => {
    const all = await ask({})
    expect(all.data).toHaveLength(10)
    const { data } = await ask({
      sorting: [{ id: "price", desc: true }],
      search: "macbook",
      page: 1,
    })
    expect(data.every(({ name }) => name.includes("MacBook"))).toBe(true)
    const prices = data.map(({ price }) => price)
    expect(prices).toEqual([...prices].sort((a, b) => b - a))
  })

  it("reads each shape of a column filter", async () => {
    const all = (await ask({})).total
    const total = async (columnFilters: ProductQuery["columnFilters"]) =>
      (await ask({ columnFilters })).total
    const apple = await total([{ id: "brand", value: ["apple"] }])
    expect(apple).toBeGreaterThan(0)
    expect(await total([{ id: "brand", value: "apple" }])).toBe(apple)
    expect(await total([rule("brand", "in", ["apple"])])).toBe(apple)
    expect(await total([rule("brand", "not.in", ["apple"])])).toBe(all - apple)
    expect(await total([{ id: "price", value: [100, 200] }])).toBe(
      await total([rule("price", "between", [100, 200])]),
    )
    expect(await total([rule("name", "empty", "")])).toBe(0)
    expect(await total([rule("price", "not.empty", "")])).toBe(all)
    expect(await total([{ id: "inStock", value: [true] }])).toBe(
      await total([rule("inStock", "eq", true)]),
    )
  })

  it("takes and before or, and still searches", async () => {
    const search = (
      text: string,
      ...rules: [string, string, unknown, "and" | "or"][]
    ) =>
      ask({
        search: {
          joinOperator: "mixed",
          search: text,
          filters: rules.map(([id, operator, value, joinOperator], i) => ({
            id,
            operator,
            value,
            joinOperator,
            variant: "text",
            filterId: String(i),
          })),
        } as ProductQuery["search"],
        pageSize: 100,
      })
    const { data } = await search(
      "",
      ["brand", "eq", "apple", "and"],
      ["price", "gt", 2000, "and"],
      ["brand", "eq", "nike", "or"],
    )
    expect(data.length).toBeGreaterThan(0)
    expect(
      data.every(
        p => (p.brand === "apple" && p.price > 2000) || p.brand === "nike",
      ),
    ).toBe(true)
    const found = await search("iphone", ["brand", "eq", "apple", "or"])
    expect(found.data.every(p => p.name.includes("iPhone"))).toBe(true)
  })

  it("counts a filter's choices without that filter", async () => {
    const { facets, total } = await ask({
      columnFilters: [{ id: "brand", value: ["apple"] }],
    })
    expect(facets.select.brand!.length).toBeGreaterThan(1)
    expect(
      facets.select.category!.reduce((sum, { count }) => sum + count, 0),
    ).toBe(total)
    expect(facets.range.price![0]).toBeLessThan(facets.range.price![1])
  })
})

describe("the Drizzle code", () => {
  it("binds values, and leaves out what it does not know", async () => {
    const answer = servers["the Drizzle code"](
      {
        ...start,
        search: "100%",
        sorting: [{ id: "password", desc: true }],
        columnFilters: [
          { id: "password", value: "x" },
          { id: "price", value: { id: "price", operator: "gt", value: {} } },
          { id: "releaseDate", value: [null, "never"] },
        ],
      },
      new AbortController().signal,
    )
    await vi.advanceTimersByTimeAsync(500)
    const { debug } = await (answer as ReturnType<typeof fetchFromSql>)
    expect(debug.sql).not.toMatch(/password|price|release_date|100/)
    expect(debug.params).toEqual(Array(3).fill("%100\\%%"))
  })
})

describe("the server table", () => {
  const loaded = () => vi.advanceTimersByTimeAsync(1000)

  it("shows the loading, the rows, an error and the rows again", async () => {
    const { container } = render(ServerSideTable)
    expect(container.querySelector("[data-slot=skeleton]")).not.toBeNull()
    expect(screen.queryByText("No products found")).toBeNull()
    await loaded()
    expect(firstCells(container)).toHaveLength(10)

    // Page 21 of the mock server fails once.
    for (let page = 1; page <= 20; page++) {
      await fireEvent.click(screen.getByRole("button", { name: /next page/i }))
      await loaded()
    }
    expect(screen.getByRole("alert").textContent).toContain("Server error")
    expect(firstCells(container)).toHaveLength(10)
    await fireEvent.click(screen.getByRole("button", { name: "Retry" }))
    await loaded()
    expect(screen.queryByRole("alert")).toBeNull()
  })

  /** The query on show, which is what the server gets. */
  const asked = (container: Element) =>
    JSON.parse(container.querySelector("pre")!.textContent!) as ProductQuery
  const nextPage = async () => {
    await fireEvent.click(screen.getByRole("button", { name: /next page/i }))
    await loaded()
  }
  const search = (value: string) =>
    fireEvent.input(screen.getByLabelText("Search table"), {
      target: { value },
    })

  it("asks for the first page of a new search, and says when it is empty", async () => {
    const { container } = render(ServerSideTable)
    await loaded()
    await nextPage()
    expect(asked(container).page).toBe(1)
    await search("macbook")
    await vi.advanceTimersByTimeAsync(20)
    expect(asked(container)).toMatchObject({ page: 0, search: "macbook" })
    await loaded()
    await nextPage()
    await fireEvent.click(
      screen.getAllByRole("button", { name: "Sort column" })[0]!,
    )
    await vi.advanceTimersByTimeAsync(20)
    await fireEvent.click(screen.getByRole("menuitem", { name: "Desc" }))
    await vi.advanceTimersByTimeAsync(20)
    expect(asked(container)).toMatchObject({
      page: 0,
      sorting: [{ id: "name", desc: true }],
    })
    await loaded()
    await search("no such thing")
    await loaded()
    await loaded()
    expect(screen.getByText("No matches found")).toBeTruthy()
  })

  it("goes to the last page there is when rows are deleted", async () => {
    const { container } = render(ServerSideTable)
    await loaded()
    await nextPage()
    await nextPage()
    rowsLeft = 25
    await nextPage()
    await loaded()
    expect(asked(container).page).toBe(2)
  })
})
