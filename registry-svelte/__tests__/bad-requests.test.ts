import { expect, it } from "vitest"
import {
  buildOrderBy,
  buildWhere,
} from "../../src/registry/svelte/examples/niko-table/shared/drizzle/build-where"
import { fetchProducts } from "../../src/registry/svelte/examples/niko-table/shared/mock-server"
import { columnIds } from "../../src/registry/svelte/examples/niko-table/shared/products"
import { readUrlTableState } from "../../src/registry/svelte/examples/niko-table/shared/use-url-table-state.svelte"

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
    ["releaseDate", "eq", "8640000000000000"],
  ] as const)
    expect(rule(id, operator, value), `${id} ${operator}`).toBeUndefined()

  expect(where("price", true)).toBeUndefined()
  expect(where("price", ["abc"])).toBeUndefined()
  expect(where("releaseDate", 8.64e15)).toBeUndefined()
  expect(where("constructor", "x")).toBeUndefined()
  expect(
    buildOrderBy({ ...request, sorting: [{ id: "constructor", desc: false }] }),
  ).toEqual([])
})

it("knows no column and no value by a name that every object has", async () => {
  for (const name of [
    "constructor",
    "__proto__",
    "toString",
    "valueOf",
    "hasOwnProperty",
  ]) {
    for (const id of ["inStock", "price", "releaseDate"]) {
      expect(where(id, [name]), `${id} ${name}`).toBeUndefined()
      for (const operator of ["eq", "neq", "gt", "in", "not.in"])
        expect(rule(id, operator, name), `${id} ${name}`).toBeUndefined()
      expect(rule(id, "in", [name]), `${id} ${name}`).toBeUndefined()
    }
    expect(where(name, "x"), name).toBeUndefined()
    expect(rule(name, "eq", "x"), name).toBeUndefined()
    expect(rule("name", name, "x"), name).toBeUndefined()
    const sorting = [{ id: name, desc: false }]
    expect(buildOrderBy({ ...request, sorting }), name).toEqual([])

    // From a link, only the table's own columns get to a server.
    const params = new URLSearchParams({
      sort: JSON.stringify(sorting),
      filters: JSON.stringify([{ id: name, value: "x" }]),
      global: JSON.stringify({ filters: [{ id: name, operator: "eq" }] }),
      cols: `{"${name}":false}`,
      pin: `{"start":["${name}"]}`,
    })
    expect(readUrlTableState(`?${params}`, columnIds), name).toEqual(
      readUrlTableState("", columnIds),
    )
    // The mock server answers such a request too.
    const answer = await fetchProducts(
      {
        ...request,
        sorting,
        columnFilters: [{ id: name, value: { id: name, operator: name } }],
      } as never,
      new AbortController().signal,
    )
    expect(answer.data, name).toHaveLength(10)
  }
})

it("keeps the values that fit, as their column holds them", () => {
  expect(rule("price", "gt", "4.5")?.params).toEqual([4.5])
  expect(rule("price", "in", ["49", "abc"])?.params).toEqual([49])
  expect(rule("inStock", "eq", "false")?.params).toEqual([false])
  expect(where("inStock", ["true"])?.params).toEqual([true])
  expect(where("price", [null, 5])?.params).toEqual([5])
  expect(rule("name", "eq", "Phone")?.params).toEqual(["Phone"])
})

it("leaves out a date in any shape but a day or two ends", () => {
  const day = 1710093600000
  for (const value of [[day], [day, day, day], ["x"], true, String(day)])
    expect(where("releaseDate", value), String(value)).toBeUndefined()
  for (const operator of ["in", "not.in", "ilike"])
    expect(rule("releaseDate", operator, [day])).toBeUndefined()
  for (const value of [day, [day, null], [day, day]])
    for (const param of where("releaseDate", value)!.params)
      expect(param).toBeInstanceOf(Date)
})

it.each([
  // Midnight does not exist: the clock goes from 24:00 to 01:00.
  ["America/Santiago", "2024-09-08T16:00Z", "2024-09-08T04:00Z", 23],
  ["Atlantic/Azores", "2024-03-31T12:00Z", "2024-03-31T01:00Z", 23],
  // There are two: the clock goes from 01:00 back to 00:00.
  ["America/Havana", "2024-11-03T17:00Z", "2024-11-03T04:00Z", 25],
  // The hour before midnight comes twice, and is the day before.
  ["America/Santiago", "2024-04-07T16:00Z", "2024-04-07T04:00Z", 24],
  ["America/Santiago", "2024-04-06T16:00Z", "2024-04-06T03:00Z", 25],
  // The clocks change later in the day.
  ["America/New_York", "2024-03-10T16:00Z", "2024-03-10T05:00Z", 23],
  ["America/New_York", "2024-11-03T16:00Z", "2024-11-03T04:00Z", 25],
  ["Asia/Tokyo", "2024-03-10T16:00Z", "2024-03-10T15:00Z", 24],
])("a day in %s that has %s starts at %s", (timeZone, noon, start, hours) => {
  const params = buildWhere({
    ...request,
    timeZone,
    columnFilters: [{ id: "releaseDate", value: Date.parse(noon) }],
  })?.params as [Date, Date]
  expect(params[0]).toEqual(new Date(start))
  expect(+params[1] - +params[0]).toBe(hours * 3_600_000)
})

it("drops the NUL character, which Postgres text cannot hold", () => {
  expect(where("name", "a\0b")?.params).toEqual(["%ab%"])
  expect(rule("name", "eq", "a\0b")?.params).toEqual(["ab"])
})
