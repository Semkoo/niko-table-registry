import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { defineComponent, nextTick, ref } from "vue"
import { fireEvent, render, screen } from "@testing-library/vue"
import ServerSideTable from "../../src/registry/vue/examples/niko-table/server-side-table.vue"
import { fetchProducts as fetchFromSql } from "../../src/registry/vue/examples/niko-table/shared/drizzle-server"
import { fetchProducts } from "../../src/registry/vue/examples/niko-table/shared/mock-server"
import type { ProductQuery } from "../../src/registry/vue/examples/niko-table/shared/products-api"
import { useLatest } from "../../src/registry/vue/examples/niko-table/shared/use-latest"
import { firstCells } from "./helpers"

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe("useLatest", () => {
  /** Mounts it with a loader whose answers the test gives, in any order. */
  function setup() {
    const input = ref("a")
    const asked: {
      input: string
      signal: AbortSignal
      answer: (text: string) => void
      fail: (reason: Error) => void
    }[] = []
    let state!: ReturnType<typeof useLatest<string, string>>
    const { unmount } = render(
      defineComponent({
        setup() {
          state = useLatest(
            () => input.value,
            // Does not look at the signal: many APIs cannot be stopped.
            (value, signal) =>
              new Promise<string>((answer, fail) =>
                asked.push({ input: value, signal, answer, fail }),
              ),
          )
          return () => null
        },
      }),
    )
    const change = async (value: string) => {
      input.value = value
      await vi.advanceTimersByTimeAsync(1000)
    }
    return { input, asked, state, change, unmount }
  }

  it("never shows a late answer over a newer one", async () => {
    const { asked, state, change } = setup()
    await change("b")
    expect(asked.map(({ input }) => input)).toEqual(["a", "b"])
    expect(asked[0]!.signal.aborted).toBe(true)

    asked[1]!.answer("B")
    await vi.advanceTimersByTimeAsync(0)
    expect([state.data.value, state.isFetching.value]).toEqual(["B", false])

    asked[0]!.answer("A")
    await vi.advanceTimersByTimeAsync(0)
    expect(state.data.value).toBe("B")
  })

  it("does not show a late error, or stop the loading for it", async () => {
    const { asked, state, change } = setup()
    await change("b")
    asked[0]!.fail(new Error("late"))
    await vi.advanceTimersByTimeAsync(0)
    expect(state.error.value).toBeUndefined()
    expect(state.isFetching.value).toBe(true)
  })

  it("keeps the rows on an error, and takes it away on a retry", async () => {
    const { asked, state, change } = setup()
    asked[0]!.answer("A")
    await vi.advanceTimersByTimeAsync(0)
    await change("b")
    asked[1]!.fail(new Error("down"))
    await vi.advanceTimersByTimeAsync(0)
    expect([state.data.value, state.error.value]).toEqual(["A", "down"])

    state.retry()
    await vi.advanceTimersByTimeAsync(1000)
    asked[2]!.answer("B")
    await vi.advanceTimersByTimeAsync(0)
    expect([state.data.value, state.error.value]).toEqual(["B", undefined])
  })

  it("asks at once, then once for a burst of changes", async () => {
    const { input, asked } = setup()
    expect(asked).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1000)
    for (const value of ["b", "bc", "bcd"]) {
      input.value = value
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
    await nextTick()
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

  it("asks for the first page of a new search, and says when it is empty", async () => {
    const { container } = render(ServerSideTable)
    await loaded()
    await fireEvent.click(screen.getByRole("button", { name: /next page/i }))
    await loaded()
    await fireEvent.update(
      screen.getByLabelText("Search table"),
      "no such thing",
    )
    await loaded()
    await loaded()
    expect(container.querySelector("pre")!.textContent).toContain('"page": 0')
    expect(screen.getByText("No matches found")).toBeTruthy()
  })
})
