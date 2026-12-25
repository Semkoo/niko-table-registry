/**
 * MOCK DRIZZLE. A small stand-in for drizzle-orm's conditions, so that the
 * guide's code runs in your browser: each one is SQL text, and also a test for
 * a row in memory. Delete this file in a real app, and import from
 * "drizzle-orm".
 */
import type { Product } from "../products.js"

/** A queryable column: its name in SQL and in the row, and what it holds. */
export type AnyPgColumn = {
  name: string
  key: keyof Product
  dataType: string
}

/** A condition: its SQL, with `?` for each value, and a test for a row. */
export type SQL = {
  sql: string
  params: unknown[]
  test: (row: Product) => boolean
}

/** One sort: its SQL, and how it compares two rows. */
export type Order = {
  sql: string
  cmp: (a: Product, b: Product) => number
}

const num = (v: unknown): number =>
  v instanceof Date ? v.getTime() : Number(v)
const lower = (v: unknown): string => String(v).toLowerCase()

export const eq = (c: AnyPgColumn, v: unknown): SQL => ({
  sql: `${c.name} = ?`,
  params: [v],
  test: r => lower(r[c.key]) === lower(v),
})
export const ne = (c: AnyPgColumn, v: unknown): SQL => ({
  sql: `${c.name} <> ?`,
  params: [v],
  test: r => lower(r[c.key]) !== lower(v),
})
/** The text inside a `contains()` pattern, as the database would match it. */
const likeText = (pattern: string): string =>
  lower(pattern).slice(1, -1).replace(/\\(.)/g, "$1")
export const ilike = (c: AnyPgColumn, v: string): SQL => ({
  sql: `${c.name} ILIKE ?`,
  params: [v],
  test: r => lower(r[c.key]).includes(likeText(v)),
})
export const notIlike = (c: AnyPgColumn, v: string): SQL => ({
  sql: `${c.name} NOT ILIKE ?`,
  params: [v],
  test: r => !lower(r[c.key]).includes(likeText(v)),
})
export const gt = (c: AnyPgColumn, v: unknown): SQL => ({
  sql: `${c.name} > ?`,
  params: [v],
  test: r => num(r[c.key]) > num(v),
})
export const gte = (c: AnyPgColumn, v: unknown): SQL => ({
  sql: `${c.name} >= ?`,
  params: [v],
  test: r => num(r[c.key]) >= num(v),
})
export const lt = (c: AnyPgColumn, v: unknown): SQL => ({
  sql: `${c.name} < ?`,
  params: [v],
  test: r => num(r[c.key]) < num(v),
})
export const lte = (c: AnyPgColumn, v: unknown): SQL => ({
  sql: `${c.name} <= ?`,
  params: [v],
  test: r => num(r[c.key]) <= num(v),
})
export const between = (c: AnyPgColumn, lo: unknown, hi: unknown): SQL => ({
  sql: `${c.name} BETWEEN ? AND ?`,
  params: [lo, hi],
  test: r => num(r[c.key]) >= num(lo) && num(r[c.key]) <= num(hi),
})
export const inArray = (c: AnyPgColumn, values: unknown[]): SQL => ({
  sql: `${c.name} IN (${values.map(() => "?").join(", ")})`,
  params: values,
  test: r => values.some(v => lower(r[c.key]) === lower(v)),
})
export const notInArray = (c: AnyPgColumn, values: unknown[]): SQL => ({
  sql: `${c.name} NOT IN (${values.map(() => "?").join(", ")})`,
  params: values,
  test: r => !values.some(v => lower(r[c.key]) === lower(v)),
})
export const isNull = (c: AnyPgColumn): SQL => ({
  sql: `${c.name} IS NULL`,
  params: [],
  test: r => r[c.key] === null || r[c.key] === undefined,
})
export const isNotNull = (c: AnyPgColumn): SQL => ({
  sql: `${c.name} IS NOT NULL`,
  params: [],
  test: r => r[c.key] !== null && r[c.key] !== undefined,
})
export const and = (...conds: (SQL | undefined)[]): SQL | undefined =>
  combine(conds, "AND")
export const or = (...conds: (SQL | undefined)[]): SQL | undefined =>
  combine(conds, "OR")
function combine(
  conds: (SQL | undefined)[],
  op: "AND" | "OR",
): SQL | undefined {
  const defined = conds.filter((c): c is SQL => c !== undefined)
  if (defined.length === 0) return undefined
  if (defined.length === 1) return defined[0]
  return {
    sql: `(${defined.map(c => c.sql).join(` ${op} `)})`,
    params: defined.flatMap(c => c.params),
    test:
      op === "AND"
        ? r => defined.every(c => c.test(r))
        : r => defined.some(c => c.test(r)),
  }
}

/** Text by the alphabet, the rest by size. */
const compare = (a: unknown, b: unknown) =>
  typeof a === "string" ? a.localeCompare(String(b)) : num(a) - num(b)
export const asc = (c: AnyPgColumn): Order => ({
  sql: `${c.name} ASC`,
  cmp: (a, b) => compare(a[c.key], b[c.key]),
})
export const desc = (c: AnyPgColumn): Order => ({
  sql: `${c.name} DESC`,
  cmp: (a, b) => compare(b[c.key], a[c.key]),
})

/** `?` as `$1`, `$2` and so on, to show it. */
export function numberParams(sql: string): string {
  let i = 0
  return sql.replace(/\?/g, () => `$${++i}`)
}
