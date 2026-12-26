import { createApp, nextTick, ref } from "vue"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import * as server from "../../src/registry/vue/blocks/transactions-table/transactions-data"
import { useTransactions } from "../../src/registry/vue/blocks/transactions-table/use-transactions"
import {
  buildOrderBy,
  buildWhere,
} from "../../src/registry/vue/examples/niko-table/shared/drizzle/build-where"

const request = {
  page: 0,
  pageSize: 10,
  sorting: [],
  search: "",
  columnFilters: [],
  timeZone: "America/New_York",
}
const where = (id: string, value: unknown) =>
  buildWhere({ ...request, columnFilters: [{ id, value }] })
const rule = (id: string, operator: string, value: unknown) =>
  where(id, { id, operator, value })

it("leaves out what Postgres would refuse", () => {
  for (const [id, operator, value] of [
    ["price", "gt", "abc"],
    ["price", "ilike", "1"],
    ["price", "not.ilike", "1"],
    ["price", "between", [{}, 5]],
    ["price", "in", ["abc"]],
    ["inStock", "eq", "maybe"],
    ["inStock", "eq", "toString"],
    ["releaseDate", "eq", "8640000000000000"],
  ] as const)
    expect(rule(id, operator, value), `${id} ${operator}`).toBeUndefined()

  expect(where("price", true)).toBeUndefined()
  expect(where("price", ["abc"])).toBeUndefined()
  expect(where("releaseDate", 8.64e15)).toBeUndefined()
  expect(where("inStock", ["constructor"])).toBeUndefined()
  expect(where("releaseDate", [1])).toBeUndefined()
  expect(where("releaseDate", [1, 2, 3])).toBeUndefined()
  expect(where("constructor", "x")).toBeUndefined()
  expect(
    buildOrderBy({ ...request, sorting: [{ id: "constructor", desc: false }] }),
  ).toEqual([])
})

it("keeps the values that fit, as their column holds them", () => {
  expect(rule("price", "gt", "4.5")?.params).toEqual([4.5])
  expect(rule("price", "in", ["49", "abc"])?.params).toEqual([49])
  expect(rule("inStock", "eq", "false")?.params).toEqual([false])
  expect(where("inStock", ["true"])?.params).toEqual([true])
  expect(where("price", [null, 5])?.params).toEqual([5])
  expect(rule("name", "eq", "Phone")?.params).toEqual(["Phone"])
})

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it("asks for the filters again after they failed, not for more of the old rows", async () => {
  const search = ref("")
  let list!: ReturnType<typeof useTransactions>
  const app = createApp({
    setup() {
      list = useTransactions(() => ({ search: search.value }))
      return () => null
    },
  })
  app.mount(document.createElement("div"))
  const old = list.rows.value
  const fetch = vi
    .spyOn(server, "fetchTransactions")
    .mockRejectedValueOnce(new Error("down"))
  const settle = async () => {
    await nextTick()
    await vi.advanceTimersByTimeAsync(5000)
  }

  search.value = "a"
  await settle()
  expect(list.hasFailed.value).toBe(true)
  expect(list.rows.value).toBe(old)

  list.loadMore()
  expect(fetch).toHaveBeenLastCalledWith(
    expect.objectContaining({ search: "a", cursor: 0 }),
  )
  await settle()
  expect(list.hasFailed.value).toBe(false)

  // Taking off a filter that failed takes off its error too.
  fetch.mockRejectedValueOnce(new Error("down"))
  search.value = "b"
  await settle()
  expect(list.hasFailed.value).toBe(true)
  search.value = "a"
  await settle()
  expect(list.hasFailed.value).toBe(false)
  app.unmount()
})

it("drops the NUL character, which Postgres text cannot hold", () => {
  expect(where("name", "a\0b")?.params).toEqual(["%ab%"])
  expect(rule("name", "eq", "a\0b")?.params).toEqual(["ab"])
})
