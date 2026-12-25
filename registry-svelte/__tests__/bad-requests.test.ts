import { expect, it } from "vitest"
import {
  buildOrderBy,
  buildWhere,
} from "../../src/registry/svelte/examples/niko-table/shared/drizzle/build-where"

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

it("keeps the values that fit, as their column holds them", () => {
  expect(rule("price", "gt", "4.5")?.params).toEqual([4.5])
  expect(rule("price", "in", ["49", "abc"])?.params).toEqual([49])
  expect(rule("inStock", "eq", "false")?.params).toEqual([false])
  expect(where("inStock", ["true"])?.params).toEqual([true])
  expect(where("price", [null, 5])?.params).toEqual([5])
  expect(rule("name", "eq", "Phone")?.params).toEqual(["Phone"])
})
