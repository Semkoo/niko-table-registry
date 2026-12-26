/**
 * MOCK SERVER. This whole file stands in for your backend: delete it, and send
 * the query to your own API.
 *
 *   export async function fetchProducts(query: ProductQuery, signal: AbortSignal) {
 *     const body = JSON.stringify(query)
 *     const answer = await fetch("/api/products", { method: "POST", body, signal })
 *     if (!answer.ok) throw new Error("Failed to fetch products")
 *     return (await answer.json()) as ProductPage
 *   }
 *
 * In SQL: `ilike` is `ILIKE '%…%'`, `in` is `= ANY(…)`, `between` and a
 * `[min, max]` are `BETWEEN`, `sorting` is `ORDER BY`, and the page is
 * `LIMIT … OFFSET …`. A facet is `SELECT brand, COUNT(*) … GROUP BY brand`.
 */
import {
  getSearchText,
  getValidFilters,
  isValidFilter,
} from "#lib/components/niko-table/lib/data-table.js"
import type { ExtendedColumnFilter } from "#lib/components/niko-table/types.js"
import { manyProducts, type Product } from "./products.js"
import type { ProductPage, ProductQuery } from "./products-api.js"

type Rule = ExtendedColumnFilter<Product>

const rows = manyProducts(2000)
const failed = new Set<number>()

export function fetchProducts(
  query: ProductQuery,
  signal: AbortSignal,
): Promise<ProductPage> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      // Every 20th page fails the first time, to show the error and "Retry".
      if (query.page && query.page % 20 === 0 && !failed.has(query.page)) {
        failed.add(query.page)
        reject(new Error("Server error: Failed to fetch products"))
      } else resolve(answer(query))
    }, 500)
    signal.addEventListener("abort", () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })
}

function answer(query: ProductQuery): ProductPage {
  const found = matching(query).sort((a, b) => compare(a, b, query.sorting))
  const start = query.page * query.pageSize
  return {
    data: found.slice(start, start + query.pageSize),
    total: found.length,
    facets: {
      select: {
        category: countValues(query, "category"),
        brand: countValues(query, "brand"),
      },
      range: rangeOf(query, "price"),
    },
  }
}

/** The rows that pass every filter, but for the ones on `except`. */
function matching(query: ProductQuery, except?: string): Product[] {
  const text = getSearchText(query.search).trim().toLowerCase()
  const groups = orGroups(query.search)
    .map(group => group.filter(rule => rule.id !== except))
    .filter(group => group.length > 0)
  return rows.filter(
    product =>
      (!text ||
        Object.values(product).some(value =>
          String(value).toLowerCase().includes(text),
        )) &&
      (!groups.length ||
        groups.some(group =>
          group.every(rule => matchesRule(product, rule)),
        )) &&
      query.columnFilters.every(
        ({ id, value }) => id === except || matchesValue(product, id, value),
      ),
  )
}

/** As in SQL, "and" goes before "or": "A and B or C" is "(A and B) or C". */
function orGroups(search: ProductQuery["search"]): Rule[][] {
  if (typeof search === "string" || !Array.isArray(search.filters)) return []
  const groups: Rule[][] = []
  for (const rule of getValidFilters(search.filters as Rule[])) {
    const startsGroup =
      !groups.length ||
      search.joinOperator === "or" ||
      rule.joinOperator === "or"
    if (startsGroup) groups.push([rule])
    else groups.at(-1)?.push(rule)
  }
  return groups
}

const lower = (value: unknown) => String(value).toLowerCase()
/** A number to compare by. Dates compare by whole days. */
const amount = (value: unknown, isDate: boolean) =>
  isDate ? new Date(Number(value)).setHours(0, 0, 0, 0) : Number(value)

/** A rule of the filter menu: `{ operator, value }`. */
function matchesRule(product: Product, rule: Rule): boolean {
  if (!isValidFilter(rule)) return true
  const cell = product[rule.id]
  const isDate = cell instanceof Date
  const own = amount(cell, isDate)
  const values = Array.isArray(rule.value) ? rule.value : [rule.value]
  const [first = NaN, last = first] = values.map(value => amount(value, isDate))
  const isOneOf = values.some(value =>
    isDate ? own === amount(value, true) : lower(cell) === lower(value),
  )
  switch (rule.operator) {
    case "eq":
    case "in":
      return isOneOf
    case "neq":
    case "not.in":
      return !isOneOf
    case "ilike":
      return lower(cell).includes(lower(rule.value))
    case "not.ilike":
      return !lower(cell).includes(lower(rule.value))
    case "gt":
      return own > first
    case "gte":
      return own >= first
    case "lt":
      return own < first
    case "lte":
      return own <= first
    case "between":
      return own >= first && own <= last
    case "empty":
      return String(cell).trim() === ""
    case "not.empty":
      return String(cell).trim() !== ""
    default:
      return true
  }
}

/** One of `columnFilters`: a rule, or the plain value of a filter in a header. */
function matchesValue(product: Product, id: string, value: unknown): boolean {
  if (value === null || value === undefined || value === "") return true
  if (typeof value === "object" && "operator" in value) {
    return matchesRule(product, value as Rule)
  }
  const cell = product[id as keyof Product]
  const isDate = cell instanceof Date
  if (Array.isArray(value)) {
    const isRange = value.length === 2 && value.some(v => typeof v !== "string")
    if (!isRange) return value.some(v => lower(v) === lower(cell))
    const own = amount(cell, isDate)
    // An open end is `null`.
    const [min, max] = value
    return (
      (min == null || own >= amount(min, isDate)) &&
      (max == null || own <= amount(max, isDate))
    )
  }
  if (isDate) return amount(cell, true) === amount(value, true)
  if (typeof value === "boolean") return cell === value
  return lower(cell).includes(lower(value))
}

function compare(a: Product, b: Product, sorting: ProductQuery["sorting"]) {
  for (const { id, desc } of sorting) {
    const [x, y] = [a[id as keyof Product], b[id as keyof Product]]
    if (x < y) return desc ? 1 : -1
    if (x > y) return desc ? -1 : 1
  }
  return 0
}

function countValues(query: ProductQuery, id: "category" | "brand") {
  const counts = new Map<string, number>()
  for (const { [id]: value } of matching(query, id)) {
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return [...counts].map(([value, count]) => ({ value, count }))
}

function rangeOf(
  query: ProductQuery,
  id: "price",
): Record<string, [number, number]> {
  const values = matching(query, id).map(product => product[id])
  return values.length
    ? { [id]: [Math.min(...values), Math.max(...values)] }
    : {}
}
