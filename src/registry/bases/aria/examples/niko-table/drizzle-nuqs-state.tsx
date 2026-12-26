"use client"

/**
 * Drizzle ORM Server-Side Table + nuqs URL state — live, mocked demo
 *
 * The Drizzle ORM guide's demo, with every state slice (page, sorting,
 * search, filters, column visibility) stored in the URL via nuqs — so any
 * view is shareable, bookmarkable, and survives reload. The query-building
 * code (`buildWhere`, `buildOrderBy`, `computeFacets`) is identical to the
 * Drizzle guide — same operators, same dispatch, same SQL — only the state
 * source changes from local `useState` to `useQueryStates`.
 *
 * The operators here are a ~80-line mock of drizzle-orm's API that compiles
 * each condition to BOTH a row predicate (executed against an in-memory
 * array in your browser) and SQL text with bound params (shown live in the
 * Generated SQL card).
 *
 * To go real: install drizzle-orm, replace the "MOCK DRIZZLE" section with
 * `import { and, or, eq, ilike, ... } from "drizzle-orm"` and your pgTable
 * schema, and move fetchProducts behind an API route — the builder code
 * stays the same. Full walkthrough: the Drizzle ORM guide in the docs.
 *
 * Prerequisites: npm install @tanstack/react-query nuqs
 *
 * nuqs needs an adapter for your router; this example wraps its own
 * NuqsAdapter (React SPA). Swap it for your framework's adapter:
 *   - Next.js App Router:   import { NuqsAdapter } from "nuqs/adapters/next/app"
 *   - Next.js Pages Router: import { NuqsAdapter } from "nuqs/adapters/next/pages"
 *   - React SPA (Vite, ..): import { NuqsAdapter } from "nuqs/adapters/react"
 * See https://nuqs.dev/docs/adapters.
 */

import { useCallback, useMemo, useState } from "react"
import {
  keepPreviousData,
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query"
import { NuqsAdapter } from "nuqs/adapters/react"
import {
  parseAsInteger,
  parseAsJson,
  parseAsString,
  useQueryStates,
} from "nuqs"
import type {
  ColumnFiltersState,
  PaginationState,
  SortingState,
  Updater,
  ColumnVisibilityState,
} from "@tanstack/react-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTable } from "@/components/niko-table/core/data-table"
import {
  DataTableHeader,
  DataTableBody,
  DataTableEmptyBody,
  DataTableSkeleton,
} from "@/components/niko-table/core/data-table-structure"
import { DataTableColumnHeader } from "@/components/niko-table/components/data-table-column-header"
import { DataTableColumnTitle } from "@/components/niko-table/components/data-table-column-title"
import { DataTableColumnSortMenu } from "@/components/niko-table/components/data-table-column-sort"
import { DataTableColumnFacetedFilterMenu } from "@/components/niko-table/components/data-table-column-faceted-filter"
import { DataTableFacetedFilter } from "@/components/niko-table/components/data-table-faceted-filter"
import { DataTableColumnSliderFilterMenu } from "@/components/niko-table/components/data-table-column-slider-filter-options"
import { DataTableColumnDateFilterMenu } from "@/components/niko-table/components/data-table-column-date-filter-options"
import { DataTableToolbarSection } from "@/components/niko-table/components/data-table-toolbar-section"
import {
  DataTableEmptyIcon,
  DataTableEmptyMessage,
  DataTableEmptyFilteredMessage,
  DataTableEmptyTitle,
  DataTableEmptyDescription,
} from "@/components/niko-table/components/data-table-empty-state"
import { DataTableSearchFilter } from "@/components/niko-table/components/data-table-search-filter"
import { DataTableViewMenu } from "@/components/niko-table/components/data-table-view-menu"
import { DataTableSortMenu } from "@/components/niko-table/components/data-table-sort-menu"
import { DataTableFilterMenu } from "@/components/niko-table/components/data-table-filter-menu"
import { DataTablePagination } from "@/components/niko-table/components/data-table-pagination"
import { daysAgo } from "@/components/niko-table/lib/format"
import {
  FILTER_VARIANTS,
  JOIN_OPERATORS,
} from "@/components/niko-table/lib/constants"
import {
  getSearchText,
  getValidFilters,
  normalizeFiltersFromUrl,
  processFiltersForLogic,
  serializeFiltersForUrl,
  withSearchText,
} from "@/components/niko-table/lib/data-table"
import { useDebounce } from "@/components/niko-table/hooks/use-debounce"
import type {
  DataTableColumnDef,
  ExtendedColumnFilter,
} from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { AlertCircle, Database, SearchX } from "lucide-react"

/* -------------------------------------------------------------------------
 * 1. The wire contract — the Server-Side Table example's, plus `timeZone`
 * ---------------------------------------------------------------------- */

type Product = {
  id: string
  name: string
  category: string
  brand: string
  price: number
  stock: number
  rating: number
  inStock: boolean
  releaseDate: Date
}

type ProductQuery = {
  page: number
  pageSize: number
  sorting: SortingState
  search: string | object
  columnFilters: ColumnFiltersState
  /** The browser's IANA time zone: date filters match its calendar days. */
  timeZone: string
}

type ProductQueryResult = {
  data: Product[]
  total: number
  facets: {
    select: Record<string, Array<{ value: string; count: number }>>
    range: Record<string, [number, number]>
  }
  /** Demo-only: the SQL a real Postgres would receive for this query. */
  debug: { sql: string; params: unknown[] }
}

/* -------------------------------------------------------------------------
 * 2. MOCK DRIZZLE — delete this section in a real app
 *
 * A miniature stand-in for drizzle-orm's condition builders with the same
 * call signatures. Each operator compiles to SQL text + bound params AND a
 * predicate so the query can run against the in-memory rows below. With
 * real Drizzle you'd write instead:
 *
 *   import { and, or, eq, ne, ilike, notIlike, gt, gte, lt, lte,
 *            between, inArray, notInArray, isNull, isNotNull, asc, desc } from "drizzle-orm"
 * ---------------------------------------------------------------------- */

/** A queryable column: SQL name, accessor into the row, and what it holds. */
type Col = { name: string; key: keyof Product; dataType: string }

/** A compiled condition: SQL text (with `?` placeholders) + predicate. */
type Cond = {
  sql: string
  params: unknown[]
  test: (row: Product) => boolean
}

type Order = { sql: string; cmp: (a: Product, b: Product) => number }

const num = (v: unknown): number =>
  v instanceof Date ? v.getTime() : Number(v)
const lower = (v: unknown): string => String(v).toLowerCase()

const eq = (c: Col, v: unknown): Cond => ({
  sql: `${c.name} = ?`,
  params: [v],
  test: r => lower(r[c.key]) === lower(v),
})
const ne = (c: Col, v: unknown): Cond => ({
  sql: `${c.name} <> ?`,
  params: [v],
  test: r => lower(r[c.key]) !== lower(v),
})
/** The text inside a `contains()` pattern, as the database would match it. */
const likeText = (pattern: string): string =>
  lower(pattern).slice(1, -1).replace(/\\(.)/g, "$1")
const ilike = (c: Col, v: string): Cond => ({
  sql: `${c.name} ILIKE ?`,
  params: [v],
  test: r => lower(r[c.key]).includes(likeText(v)),
})
const notIlike = (c: Col, v: string): Cond => ({
  sql: `${c.name} NOT ILIKE ?`,
  params: [v],
  test: r => !lower(r[c.key]).includes(likeText(v)),
})
const gt = (c: Col, v: unknown): Cond => ({
  sql: `${c.name} > ?`,
  params: [v],
  test: r => num(r[c.key]) > num(v),
})
const gte = (c: Col, v: unknown): Cond => ({
  sql: `${c.name} >= ?`,
  params: [v],
  test: r => num(r[c.key]) >= num(v),
})
const lt = (c: Col, v: unknown): Cond => ({
  sql: `${c.name} < ?`,
  params: [v],
  test: r => num(r[c.key]) < num(v),
})
const lte = (c: Col, v: unknown): Cond => ({
  sql: `${c.name} <= ?`,
  params: [v],
  test: r => num(r[c.key]) <= num(v),
})
const between = (c: Col, lo: unknown, hi: unknown): Cond => ({
  sql: `${c.name} BETWEEN ? AND ?`,
  params: [lo, hi],
  test: r => num(r[c.key]) >= num(lo) && num(r[c.key]) <= num(hi),
})
const inArray = (c: Col, values: unknown[]): Cond => ({
  sql: `${c.name} IN (${values.map(() => "?").join(", ")})`,
  params: values,
  test: r => values.some(v => lower(r[c.key]) === lower(v)),
})
const notInArray = (c: Col, values: unknown[]): Cond => ({
  sql: `${c.name} NOT IN (${values.map(() => "?").join(", ")})`,
  params: values,
  test: r => !values.some(v => lower(r[c.key]) === lower(v)),
})
const isNull = (c: Col): Cond => ({
  sql: `${c.name} IS NULL`,
  params: [],
  test: r => r[c.key] === null || r[c.key] === undefined,
})
const isNotNull = (c: Col): Cond => ({
  sql: `${c.name} IS NOT NULL`,
  params: [],
  test: r => r[c.key] !== null && r[c.key] !== undefined,
})
const and = (...conds: (Cond | undefined)[]): Cond | undefined =>
  combine(conds, "AND")
const or = (...conds: (Cond | undefined)[]): Cond | undefined =>
  combine(conds, "OR")
function combine(
  conds: (Cond | undefined)[],
  op: "AND" | "OR",
): Cond | undefined {
  const defined = conds.filter((c): c is Cond => c !== undefined)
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
const asc = (c: Col): Order => ({
  sql: `${c.name} ASC`,
  cmp: (a, b) => (num(a[c.key]) < num(b[c.key]) ? -1 : 1),
})
const desc = (c: Col): Order => ({
  sql: `${c.name} DESC`,
  cmp: (a, b) => (num(a[c.key]) > num(b[c.key]) ? -1 : 1),
})

// Text columns compare as strings, not numbers
const strCmp =
  (c: Col, dir: 1 | -1) =>
  (a: Product, b: Product): number =>
    dir * String(a[c.key]).localeCompare(String(b[c.key]))

/** Render `?` placeholders as $1..$n for display. */
function numberParams(sql: string): string {
  let i = 0
  return sql.replace(/\?/g, () => `$${++i}`)
}

/* -------------------------------------------------------------------------
 * 3. Schema + column mapping — mirrors db/schema.ts in the guide
 * ---------------------------------------------------------------------- */

const products = {
  id: { name: "id", key: "id", dataType: "string" },
  name: { name: "name", key: "name", dataType: "string" },
  category: { name: "category", key: "category", dataType: "string" },
  brand: { name: "brand", key: "brand", dataType: "string" },
  price: { name: "price", key: "price", dataType: "number" },
  stock: { name: "stock", key: "stock", dataType: "number" },
  rating: { name: "rating", key: "rating", dataType: "number" },
  inStock: { name: "in_stock", key: "inStock", dataType: "boolean" },
  releaseDate: { name: "release_date", key: "releaseDate", dataType: "date" },
} satisfies Record<string, Col>

/** UI column id → Drizzle column. */
const columnMap: Record<string, Col> = {
  name: products.name,
  category: products.category,
  brand: products.brand,
  price: products.price,
  stock: products.stock,
  rating: products.rating,
  inStock: products.inStock,
  releaseDate: products.releaseDate,
}

function findColumn(id: string): Col | undefined {
  // `hasOwn`: every object has a `constructor`, and an id can come from a link.
  return Object.hasOwn(columnMap, id) ? columnMap[id] : undefined
}

/** Columns the global search input scans. */
const searchableColumns = [products.name, products.category, products.brand]

/* -------------------------------------------------------------------------
 * 4. Filters → WHERE / ORDER BY — this code is the guide's code, verbatim
 * ---------------------------------------------------------------------- */

type MenuFilter = ExtendedColumnFilter<Product>

/** `ILIKE` and `""` are errors on a number. */
function isText(column: Col): boolean {
  return column.dataType.startsWith("string")
}

/** Postgres text cannot hold the NUL character, and a link can carry one. */
function withoutNul(value: unknown): string {
  return String(value).replaceAll("\0", "")
}

/**
 * A value as its column holds it. `undefined` when the column cannot: Postgres
 * would refuse the whole query, and anyone can edit a link.
 */
function toColumnValue(column: Col, value: unknown): unknown {
  if (value == null || typeof value === "object") return undefined
  const text = withoutNul(value)
  if (isText(column)) return text
  if (column.dataType.startsWith("boolean")) {
    return text === "true" ? true : text === "false" ? false : undefined
  }
  // Dates have their own branches below.
  if (!column.dataType.startsWith("number")) return undefined
  const number =
    value === "" || typeof value === "boolean" ? NaN : Number(value)
  return Number.isFinite(number) ? number : undefined
}

function toColumnValues(column: Col, values: unknown): unknown[] {
  if (!Array.isArray(values)) return []
  return values
    .map(value => toColumnValue(column, value))
    .filter(value => value !== undefined)
}

/** LIKE pattern for "contains". `%`, `_` and `\` in the text match themselves. */
function contains(text: unknown): string {
  return `%${withoutNul(text).replace(/[\\%_]/g, "\\$&")}%`
}

/** A rule with no value yet is ignored ("is empty" / "is not empty" need none). */
function hasValue(filter: MenuFilter): boolean {
  if (filter.operator === "empty" || filter.operator === "not.empty")
    return true
  const values = Array.isArray(filter.value) ? filter.value : [filter.value]
  return values.length > 0 && values.every(v => v !== "" && v != null)
}

/** Some 1,900 years, before and after 1970. */
const MAX_TIME = 6e13

/** A timestamp from the browser. `NaN` when it is not one a database takes. */
function toTime(value: unknown): number {
  const time = value == null || value === "" ? NaN : Number(value)
  return Math.abs(time) <= MAX_TIME ? time : NaN
}

/** How far `timeZone`'s clock is ahead of UTC at `time`, in ms. */
function zoneOffset(time: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(time)
  const part = (type: string) => Number(parts.find(p => p.type === type)?.value)
  const clock = Date.UTC(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour"),
    part("minute"),
    part("second"),
  )
  return clock - Math.floor(time / 1000) * 1000
}

/**
 * Midnight that starts the calendar day `time` falls on in the user's
 * `timeZone`, `days` days later. Calendar days, not 24 hours: a day is 23 or
 * 25 hours when the clocks change.
 */
function startOfDay(time: number, timeZone: string, days = 0): Date {
  const clock = new Date(time + zoneOffset(time, timeZone))
  const midnight = Date.UTC(
    clock.getUTCFullYear(),
    clock.getUTCMonth(),
    clock.getUTCDate() + days,
  )
  // The offset at that midnight: guess with the offset at UTC midnight, then check.
  const guess = midnight - zoneOffset(midnight, timeZone)
  return new Date(midnight - zoneOffset(guess, timeZone))
}

/**
 * A menu rule on a timestamp column. The menu sends millisecond timestamps
 * as strings and, like the client, compares whole calendar days in the
 * user's time zone.
 */
function menuDateFilterToSql(
  column: Col,
  filter: MenuFilter,
  timeZone: string,
): Cond | undefined {
  // These need no date: a saved rule may carry an empty list.
  if (filter.operator === "empty") return isNull(column)
  if (filter.operator === "not.empty") return isNotNull(column)

  const [from = NaN, to = from] = (
    Array.isArray(filter.value) ? filter.value : [filter.value]
  ).map(toTime)
  if (isNaN(from) || isNaN(to)) return undefined
  const first = startOfDay(from, timeZone)
  const afterFirst = startOfDay(from, timeZone, 1)
  const afterLast = startOfDay(to, timeZone, 1)

  switch (filter.operator) {
    case "eq":
      return and(gte(column, first), lt(column, afterFirst))
    case "neq":
      return or(lt(column, first), gte(column, afterFirst))
    case "gt":
      return gte(column, afterFirst)
    case "gte":
      return gte(column, first)
    case "lt":
      return lt(column, first)
    case "lte":
      return lt(column, afterFirst)
    case "between":
      return and(gte(column, first), lt(column, afterLast))
    default:
      return undefined
  }
}

/** One advanced-filter-menu rule → SQL condition. */
function menuFilterToSql(
  filter: MenuFilter,
  timeZone: string,
): Cond | undefined {
  const column = findColumn(filter.id)
  if (!column || !hasValue(filter)) return undefined
  if (filter.id === "releaseDate")
    return menuDateFilterToSql(column, filter, timeZone)
  const value = filter.value
  const single = toColumnValue(column, value)
  const several = toColumnValues(column, value)

  switch (filter.operator) {
    case "ilike":
      return isText(column) ? ilike(column, contains(value)) : undefined
    case "not.ilike":
      return isText(column) ? notIlike(column, contains(value)) : undefined
    case "eq":
      return single === undefined ? undefined : eq(column, single)
    case "neq":
      return single === undefined ? undefined : ne(column, single)
    case "gt":
      return single === undefined ? undefined : gt(column, single)
    case "gte":
      return single === undefined ? undefined : gte(column, single)
    case "lt":
      return single === undefined ? undefined : lt(column, single)
    case "lte":
      return single === undefined ? undefined : lte(column, single)
    case "between":
      return several.length === 2
        ? between(column, several[0], several[1])
        : undefined
    case "in":
      return several.length > 0 ? inArray(column, several) : undefined
    case "not.in":
      return several.length > 0 ? notInArray(column, several) : undefined
    case "empty":
      return or(isNull(column), isText(column) ? eq(column, "") : undefined)
    case "not.empty":
      return and(isNotNull(column), isText(column) ? ne(column, "") : undefined)
    default:
      return undefined
  }
}

/** One columnFilters entry (widget value OR menu filter) → SQL condition. */
function columnFilterToSql(
  id: string,
  value: unknown,
  timeZone: string,
): Cond | undefined {
  // advanced filter menu entries carry an `operator`
  if (
    value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    "operator" in value
  ) {
    return menuFilterToSql(value as MenuFilter, timeZone)
  }

  const column = findColumn(id)
  if (!column || value == null || value === "") return undefined

  // single date filter: bare ms timestamp → match its whole calendar day
  if (typeof value === "number" && id === "releaseDate") {
    if (isNaN(toTime(value))) return undefined
    return and(
      gte(column, startOfDay(value, timeZone)),
      lt(column, startOfDay(value, timeZone, 1)),
    )
  }

  // [from, to] from the date-range picker: whole days, both ends kept
  // (null = open-ended)
  if (Array.isArray(value) && value.length === 2 && id === "releaseDate") {
    const [from = NaN, to = NaN] = value.map(toTime)
    return and(
      isNaN(from) ? undefined : gte(column, startOfDay(from, timeZone)),
      isNaN(to) ? undefined : lt(column, startOfDay(to, timeZone, 1)),
    )
  }

  // [min, max] tuple from slider filters (null = open-ended)
  if (
    Array.isArray(value) &&
    value.length === 2 &&
    !value.every(v => typeof v === "string")
  ) {
    const [lo, hi] = value.map(end => toColumnValue(column, end))
    if (lo != null && hi != null) return between(column, lo, hi)
    if (lo != null) return gte(column, lo)
    if (hi != null) return lte(column, hi)
    return undefined
  }

  // string[] from faceted multi-select
  if (Array.isArray(value)) {
    const values = toColumnValues(column, value)
    return values.length > 0 ? inArray(column, values) : undefined
  }

  if (typeof value === "boolean") {
    const isOn = toColumnValue(column, value)
    return isOn === undefined ? undefined : eq(column, isOn)
  }

  return isText(column) ? ilike(column, contains(value)) : undefined
}

/**
 * All conditions for a query. `excludeColumnId` powers facet computation:
 * a column's facet is computed under every filter EXCEPT its own.
 */
function buildWhere(
  query: ProductQuery,
  excludeColumnId?: string,
): Cond | undefined {
  const conditions: (Cond | undefined)[] = []

  // global text search across the searchable columns
  const term = getSearchText(query.search).trim()
  if (term) {
    conditions.push(or(...searchableColumns.map(c => ilike(c, contains(term)))))
  }

  // OR / MIXED logic from the advanced filter menu (rides in `search`)
  if (
    typeof query.search === "object" &&
    query.search &&
    "filters" in query.search
  ) {
    // AND binds tighter than OR, as in SQL: "A AND B OR C" is
    // "(A AND B) OR C". Split the rules at each OR, then AND each group.
    // Rules with no value are ignored.
    // A top-level "or" payload ORs every rule.
    const filterObj = query.search as {
      filters: MenuFilter[]
      joinOperator?: string
    }
    const allOr = filterObj.joinOperator === JOIN_OPERATORS.OR
    const groups: MenuFilter[][] = []
    for (const filter of getValidFilters(filterObj.filters ?? [])) {
      if (
        groups.length === 0 ||
        allOr ||
        filter.joinOperator === JOIN_OPERATORS.OR
      ) {
        groups.push([])
      }
      // a column's facet ignores that column's own rules
      if (filter.id !== excludeColumnId) groups[groups.length - 1]!.push(filter)
    }
    conditions.push(
      or(
        ...groups.map(group =>
          and(...group.map(rule => menuFilterToSql(rule, query.timeZone))),
        ),
      ),
    )
  }

  // AND logic: every columnFilters entry must match
  for (const filter of query.columnFilters) {
    if (filter.id === excludeColumnId) continue
    conditions.push(columnFilterToSql(filter.id, filter.value, query.timeZone))
  }

  return and(...conditions)
}

/** query.sorting → ORDER BY. */
function buildOrderBy(query: ProductQuery): Order[] {
  return query.sorting.flatMap(({ id, desc: isDesc }) => {
    const column = findColumn(id)
    if (!column) return []
    const order = isDesc ? desc(column) : asc(column)
    // mock-only: text columns need string comparison for the predicate
    return isText(column)
      ? { ...order, cmp: strCmp(column, isDesc ? -1 : 1) }
      : order
  })
}

/* -------------------------------------------------------------------------
 * 5. MOCK DATABASE + API — with real Drizzle this is an API route
 *    executing db.select().from(products).where(...).orderBy(...)
 * ---------------------------------------------------------------------- */

const baseProducts: Product[] = [
  {
    id: "1",
    name: "iPhone 15 Pro",
    category: "electronics",
    brand: "apple",
    price: 999,
    stock: 45,
    rating: 5,
    inStock: true,
    releaseDate: daysAgo(5),
  },
  {
    id: "2",
    name: "Galaxy S24 Ultra",
    category: "electronics",
    brand: "samsung",
    price: 1199,
    stock: 32,
    rating: 5,
    inStock: true,
    releaseDate: daysAgo(10),
  },
  {
    id: "3",
    name: "Air Jordan 1",
    category: "sports",
    brand: "nike",
    price: 170,
    stock: 8,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(25),
  },
  {
    id: "4",
    name: "Ultraboost 23",
    category: "sports",
    brand: "adidas",
    price: 190,
    stock: 15,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(50),
  },
  {
    id: "5",
    name: "PlayStation 5",
    category: "electronics",
    brand: "sony",
    price: 499,
    stock: 0,
    rating: 5,
    inStock: false,
    releaseDate: daysAgo(365),
  },
  {
    id: "6",
    name: "OLED C3 TV",
    category: "electronics",
    brand: "lg",
    price: 1499,
    stock: 12,
    rating: 5,
    inStock: true,
    releaseDate: daysAgo(90),
  },
  {
    id: "7",
    name: "XPS 15 Laptop",
    category: "electronics",
    brand: "dell",
    price: 1899,
    stock: 20,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(120),
  },
  {
    id: "8",
    name: "Spectre x360",
    category: "electronics",
    brand: "hp",
    price: 1599,
    stock: 18,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(15),
  },
  {
    id: "9",
    name: "MacBook Pro 16",
    category: "electronics",
    brand: "apple",
    price: 2499,
    stock: 25,
    rating: 5,
    inStock: true,
    releaseDate: daysAgo(30),
  },
  {
    id: "10",
    name: "Galaxy Book3",
    category: "electronics",
    brand: "samsung",
    price: 1399,
    stock: 14,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(180),
  },
  {
    id: "11",
    name: "Running Shorts",
    category: "clothing",
    brand: "nike",
    price: 45,
    stock: 120,
    rating: 3,
    inStock: true,
    releaseDate: daysAgo(60),
  },
  {
    id: "12",
    name: "Training Jacket",
    category: "clothing",
    brand: "adidas",
    price: 85,
    stock: 65,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(45),
  },
  {
    id: "13",
    name: "Garden Tools Set",
    category: "home-garden",
    brand: "hp",
    price: 120,
    stock: 30,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(75),
  },
  {
    id: "14",
    name: "Programming Book",
    category: "books",
    brand: "dell",
    price: 60,
    stock: 50,
    rating: 5,
    inStock: true,
    releaseDate: daysAgo(200),
  },
  {
    id: "15",
    name: "Wireless Mouse",
    category: "electronics",
    brand: "lg",
    price: 35,
    stock: 200,
    rating: 3,
    inStock: true,
    releaseDate: daysAgo(150),
  },
]

// The "database" — 15 base products expanded to 500 rows.
const productRows: Product[] = Array.from({ length: 500 }, (_, i) => {
  const base = baseProducts[i % baseProducts.length]
  const variation = Math.floor(i / baseProducts.length)
  return {
    ...base,
    id: `${base.id}-${variation}`,
    name: variation > 0 ? `${base.name} (${variation + 1})` : base.name,
    price: base.price + variation * 10,
    stock: Math.max(0, base.stock - variation * 5),
    inStock: base.stock - variation * 5 > 0,
    releaseDate: new Date(
      base.releaseDate.getTime() - variation * 24 * 60 * 60 * 1000,
    ),
  }
})

const FACET_SELECT_COLUMNS = ["category", "brand"] as const
const FACET_RANGE_COLUMNS = ["price"] as const

/** Grouped counts / min-max with the column's own filter excluded. */
function computeFacets(query: ProductQuery): ProductQueryResult["facets"] {
  const select: ProductQueryResult["facets"]["select"] = {}
  const range: ProductQueryResult["facets"]["range"] = {}

  for (const col of FACET_SELECT_COLUMNS) {
    const where = buildWhere(query, col)
    const rows = where ? productRows.filter(where.test) : productRows
    const counts = new Map<string, number>()
    for (const row of rows) {
      const v = String(row[col])
      counts.set(v, (counts.get(v) ?? 0) + 1)
    }
    select[col] = [...counts.entries()]
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => a.value.localeCompare(b.value))
  }
  for (const col of FACET_RANGE_COLUMNS) {
    const where = buildWhere(query, col)
    const rows = where ? productRows.filter(where.test) : productRows
    if (rows.length === 0) continue
    const values = rows.map(r => Number(r[col]))
    range[col] = [Math.min(...values), Math.max(...values)]
  }

  return { select, range }
}

/**
 * The fake API route. With real Drizzle this is:
 *
 *   const [data, [{ total }], facets] = await Promise.all([
 *     db.select().from(products).where(where)
 *       .orderBy(...buildOrderBy(query))
 *       .limit(query.pageSize).offset(query.page * query.pageSize),
 *     db.select({ total: count() }).from(products).where(where),
 *     computeFacets(query),
 *   ])
 */
function fetchProducts(
  query: ProductQuery,
  delay = 400,
): Promise<ProductQueryResult> {
  return new Promise(resolve => {
    setTimeout(() => {
      const where = buildWhere(query)
      const orderBy = buildOrderBy(query)

      let rows = where ? productRows.filter(where.test) : [...productRows]
      if (orderBy.length > 0) {
        rows = [...rows].sort((a, b) => {
          for (const order of orderBy) {
            const result = order.cmp(a, b)
            if (result !== 0) return result
          }
          return 0
        })
      }

      const total = rows.length
      const offset = query.page * query.pageSize
      const data = rows.slice(offset, offset + query.pageSize)

      // the statement a real Postgres would receive
      const sql = numberParams(
        [
          "SELECT * FROM products",
          where ? `WHERE ${where.sql}` : "",
          orderBy.length > 0
            ? `ORDER BY ${orderBy.map(o => o.sql).join(", ")}`
            : "",
          `LIMIT ${query.pageSize} OFFSET ${offset}`,
        ]
          .filter(Boolean)
          .join("\n"),
      )

      resolve({
        data,
        total,
        facets: computeFacets(query),
        debug: { sql, params: where?.params ?? [] },
      })
    }, delay)
  })
}

/* -------------------------------------------------------------------------
 * 6. Columns — same as the Server-Side Table example
 * ---------------------------------------------------------------------- */

const categoryOptions = [
  { label: "Electronics", value: "electronics" },
  { label: "Clothing", value: "clothing" },
  { label: "Home & Garden", value: "home-garden" },
  { label: "Sports", value: "sports" },
  { label: "Books", value: "books" },
]

const brandOptions = [
  { label: "Apple", value: "apple" },
  { label: "Samsung", value: "samsung" },
  { label: "Nike", value: "nike" },
  { label: "Adidas", value: "adidas" },
  { label: "Sony", value: "sony" },
  { label: "LG", value: "lg" },
  { label: "Dell", value: "dell" },
  { label: "HP", value: "hp" },
]

type ProductFacets = ProductQueryResult["facets"]

type FacetOption = { label: string; value: string; count?: number }

/** Merge server facet counts onto a static option list (count 0 when absent). */
function mergeCounts(
  staticOpts: FacetOption[],
  facet: Array<{ value: string; count: number }> | undefined,
): FacetOption[] {
  if (!facet) return staticOpts
  const m = new Map(facet.map(f => [f.value, f.count]))
  return staticOpts.map(opt => ({ ...opt, count: m.get(opt.value) ?? 0 }))
}

/** Selected values for a column, tolerating the menu/faceted `{ value }` shape. */
function selectedFacetValues(
  columnFilters: ColumnFiltersState,
  columnId: string,
): Set<string> {
  const entry = columnFilters.find(f => f.id === columnId)
  if (!entry) return new Set()
  let raw: unknown = entry.value
  if (raw && typeof raw === "object" && !Array.isArray(raw) && "value" in raw) {
    raw = (raw as { value: unknown }).value
  }
  if (raw == null || raw === "") return new Set()
  const values = Array.isArray(raw) ? raw : [raw]
  return new Set(values.filter(v => v != null && v !== "").map(String))
}

/**
 * Toolbar facets carry server counts and must narrow to values still present
 * in the results — like the header funnels do. The client only holds the
 * current page, so narrowing happens here from the server counts: drop count-0
 * options, but keep any currently-selected value so it stays visible and
 * removable.
 */
function narrowFacetOptions(
  opts: FacetOption[],
  columnFilters: ColumnFiltersState,
  columnId: string,
): FacetOption[] {
  const selected = selectedFacetValues(columnFilters, columnId)
  return opts.filter(o => o.count !== 0 || selected.has(o.value))
}

function buildColumns(facets?: ProductFacets): DataTableColumnDef<Product>[] {
  const categoryOpts = mergeCounts(categoryOptions, facets?.select.category)
  const brandOpts = mergeCounts(brandOptions, facets?.select.brand)
  const priceRange = facets?.range.price

  return [
    {
      accessorKey: "name",
      header: () => (
        <DataTableColumnHeader>
          <DataTableColumnTitle />
          <DataTableColumnSortMenu />
        </DataTableColumnHeader>
      ),
      meta: {
        label: "Product Name",
        variant: FILTER_VARIANTS.TEXT,
      },
      enableColumnFilter: true,
    },
    {
      accessorKey: "category",
      header: () => (
        <DataTableColumnHeader>
          <DataTableColumnTitle />
          <DataTableColumnSortMenu variant={FILTER_VARIANTS.TEXT} />
          <DataTableColumnFacetedFilterMenu options={categoryOpts} />
        </DataTableColumnHeader>
      ),
      meta: {
        label: "Category",
        variant: FILTER_VARIANTS.SELECT,
        options: categoryOptions,
        autoOptions: false,
      },
      cell: ({ row }) => {
        const category = row.getValue("category") as string
        const option = categoryOptions.find(opt => opt.value === category)
        return <span>{option?.label || category}</span>
      },
      enableColumnFilter: true,
    },
    {
      accessorKey: "brand",
      header: () => (
        <DataTableColumnHeader>
          <DataTableColumnTitle />
          <DataTableColumnSortMenu variant={FILTER_VARIANTS.TEXT} />
          <DataTableColumnFacetedFilterMenu options={brandOpts} />
        </DataTableColumnHeader>
      ),
      meta: {
        label: "Brand",
        variant: FILTER_VARIANTS.SELECT,
        options: brandOptions,
        autoOptions: false,
      },
      enableColumnFilter: true,
    },
    {
      accessorKey: "price",
      header: () => (
        <DataTableColumnHeader>
          <DataTableColumnTitle />
          <DataTableColumnSortMenu variant={FILTER_VARIANTS.NUMBER} />
          <DataTableColumnSliderFilterMenu range={priceRange} />
        </DataTableColumnHeader>
      ),
      meta: {
        label: "Price",
        unit: "$",
        variant: FILTER_VARIANTS.NUMBER,
      },
      cell: ({ row }) => {
        const price = parseFloat(row.getValue("price"))
        return <div className="font-medium">${price.toFixed(2)}</div>
      },
      enableColumnFilter: true,
    },
    {
      accessorKey: "stock",
      header: () => (
        <DataTableColumnHeader>
          <DataTableColumnTitle />
          <DataTableColumnSortMenu variant={FILTER_VARIANTS.NUMBER} />
        </DataTableColumnHeader>
      ),
      meta: {
        label: "Stock",
        variant: FILTER_VARIANTS.NUMBER,
      },
      enableColumnFilter: true,
    },
    {
      accessorKey: "rating",
      header: () => (
        <DataTableColumnHeader>
          <DataTableColumnTitle />
          <DataTableColumnSortMenu variant={FILTER_VARIANTS.NUMBER} />
        </DataTableColumnHeader>
      ),
      meta: {
        label: "Rating",
        variant: FILTER_VARIANTS.NUMBER,
      },
      cell: ({ row }) => {
        const rating = Number(row.getValue("rating"))
        return (
          <div className="flex items-center gap-1">
            <span>{rating}</span>
            <span aria-hidden="true">★</span>
          </div>
        )
      },
      enableColumnFilter: true,
    },
    {
      accessorKey: "inStock",
      header: () => (
        <DataTableColumnHeader>
          <DataTableColumnTitle />
          <DataTableColumnSortMenu />
          <DataTableColumnFacetedFilterMenu />
        </DataTableColumnHeader>
      ),
      meta: {
        label: "In Stock",
        variant: FILTER_VARIANTS.BOOLEAN,
      },
      cell: ({ row }) => {
        const inStock = Boolean(row.getValue("inStock"))
        return (
          <Badge variant={inStock ? "default" : "secondary"}>
            {inStock ? "Yes" : "No"}
          </Badge>
        )
      },
      enableColumnFilter: true,
    },
    {
      accessorKey: "releaseDate",
      header: () => (
        <DataTableColumnHeader>
          <DataTableColumnTitle />
          <DataTableColumnSortMenu />
          <DataTableColumnDateFilterMenu />
        </DataTableColumnHeader>
      ),
      meta: {
        label: "Release Date",
        variant: FILTER_VARIANTS.DATE,
      },
      cell: ({ row }) => {
        const date = row.getValue("releaseDate") as Date
        return <span>{date.toLocaleDateString("en-US")}</span>
      },
      enableColumnFilter: true,
    },
  ]
}

/* -------------------------------------------------------------------------
 * 7. The table — same wiring as the Server-Side Table example
 * ---------------------------------------------------------------------- */

/** True when a columnFilters entry value came from the advanced filter menu. */
function isMenuFilterValue(
  value: unknown,
): value is ExtendedColumnFilter<Product> {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    "operator" in value
  )
}

/* -------------------------------------------------------------------------
 * URL state (nuqs)
 *
 * One parser per state slice. The parser keys double as the URL param names,
 * e.g. ?page=2&perPage=20&sort=[{"id":"price","desc":true}]. Identical to the
 * server-side-nuqs example — the only difference in this file is the Drizzle
 * data layer.
 * ---------------------------------------------------------------------- */

/** OR/MIXED filter payload from the advanced filter menu. */
type GlobalFilterObject = {
  filters: ExtendedColumnFilter<Product>[]
  joinOperator: string
}

const tableStateParsers = {
  page: parseAsInteger.withDefault(0),
  perPage: parseAsInteger.withDefault(10),
  sort: parseAsJson<SortingState>(value => value as SortingState).withDefault(
    [],
  ),
  // Mixed-shape columnFilters (widget values + menu filter objects); filterIds
  // are stripped on write and regenerated on read to keep URLs short
  filters: parseAsJson<ColumnFiltersState>(
    value => value as ColumnFiltersState,
  ).withDefault([]),
  search: parseAsString.withDefault(""),
  // OR/MIXED advanced filters — only ever an object. No default: nuqs yields
  // `null` when the param is absent
  global: parseAsJson<GlobalFilterObject | null>(value => {
    if (value && typeof value === "object" && "filters" in value) {
      return value as GlobalFilterObject
    }
    return null
  }),
  cols: parseAsJson<ColumnVisibilityState>(
    value => value as ColumnVisibilityState,
  ).withDefault({}),
}

/** Strip filterIds from menu-authored entries to keep URLs short. */
function serializeColumnFiltersForUrl(
  filters: ColumnFiltersState,
): ColumnFiltersState {
  return filters.map(f => {
    if (isMenuFilterValue(f.value)) {
      const [serialized] = serializeFiltersForUrl([f.value])
      return { id: f.id, value: serialized }
    }
    return f
  })
}

function DrizzleNuqsTableContent() {
  const [urlParams, setUrlParams] = useQueryStates(tableStateParsers, {
    history: "replace",
    scroll: false,
    shallow: true,
  })

  // URL → TanStack table state
  const pagination = useMemo<PaginationState>(
    () => ({ pageIndex: urlParams.page, pageSize: urlParams.perPage }),
    [urlParams.page, urlParams.perPage],
  )
  const sorting = urlParams.sort
  const columnFilters = urlParams.filters
  const columnVisibility = urlParams.cols
  // The search text and the OR/MIXED rules share the globalFilter slot
  const globalFilter = useMemo(
    () => withSearchText(urlParams.global, urlParams.search),
    [urlParams.global, urlParams.search],
  )

  // Debounce search + columnFilters as ONE snapshot, not separately. A single
  // advanced-menu action can write both URL params at once; debouncing them
  // on their own clocks would let the undebounced field reach the request
  // slightly ahead of the other, transiently mixing a new filter with a
  // stale one (and the reverse on clear). Sorting/pagination stay undebounced.
  const debouncedInput = useDebounce(
    useMemo(
      () => ({ search: globalFilter, columnFilters }),
      [globalFilter, columnFilters],
    ),
    300,
  )

  const {
    data: queryData,
    isLoading,
    error: queryError,
    isFetching,
    isPlaceholderData,
    refetch,
  } = useQuery({
    queryKey: [
      "drizzle-products",
      pagination.pageIndex,
      pagination.pageSize,
      sorting,
      debouncedInput.search,
      debouncedInput.columnFilters,
    ],
    queryFn: () =>
      fetchProducts({
        page: pagination.pageIndex,
        pageSize: pagination.pageSize,
        sorting,
        search: debouncedInput.search,
        columnFilters: debouncedInput.columnFilters,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    placeholderData: keepPreviousData,
  })

  const data = queryData?.data ?? []
  const totalCount = queryData?.total ?? 0
  const pageCount =
    totalCount > 0 ? Math.ceil(totalCount / pagination.pageSize) : 1

  const columns = useMemo(
    () => buildColumns(queryData?.facets),
    [queryData?.facets],
  )

  // Toolbar facet options: server counts merged in, then narrowed to values
  // still present in the results (count-0 dropped, current selection pinned).
  const facets = queryData?.facets
  const categoryFacetOptions = useMemo(
    () =>
      narrowFacetOptions(
        mergeCounts(categoryOptions, facets?.select.category),
        columnFilters,
        "category",
      ),
    [facets?.select.category, columnFilters],
  )
  const brandFacetOptions = useMemo(
    () =>
      narrowFacetOptions(
        mergeCounts(brandOptions, facets?.select.brand),
        columnFilters,
        "brand",
      ),
    [facets?.select.brand, columnFilters],
  )

  const error =
    queryError instanceof Error
      ? queryError.message
      : queryError
        ? "Failed to fetch data"
        : null

  // TanStack table state → URL. Every filter/sort change resets to the first
  // page — the old page index may not exist in the new result set.
  const handlePaginationChange = useCallback(
    (updater: Updater<PaginationState>) => {
      const next = typeof updater === "function" ? updater(pagination) : updater
      void setUrlParams({ page: next.pageIndex, perPage: next.pageSize })
    },
    [pagination, setUrlParams],
  )

  const handleSortingChange = useCallback(
    (updater: Updater<SortingState>) => {
      const next = typeof updater === "function" ? updater(sorting) : updater
      void setUrlParams({ sort: next.length > 0 ? next : null, page: 0 })
    },
    [sorting, setUrlParams],
  )

  const handleColumnFiltersChange = useCallback(
    (updater: Updater<ColumnFiltersState>) => {
      const next =
        typeof updater === "function" ? updater(columnFilters) : updater
      void setUrlParams({
        filters: next.length > 0 ? serializeColumnFiltersForUrl(next) : null,
        page: 0,
      })
    },
    [columnFilters, setUrlParams],
  )

  const handleColumnVisibilityChange = useCallback(
    (updater: Updater<ColumnVisibilityState>) => {
      const next =
        typeof updater === "function" ? updater(columnVisibility) : updater
      void setUrlParams({ cols: Object.keys(next).length > 0 ? next : null })
    },
    [columnVisibility, setUrlParams],
  )

  const handleGlobalFilterChange = useCallback(
    (value: string | object) => {
      void setUrlParams({
        search: getSearchText(value) || null,
        // Text alone: the rules were cleared. handleMenuFiltersChange sets them.
        ...(typeof value === "string" && { global: null }),
        page: 0,
      })
    },
    [setUrlParams],
  )

  const menuFilters = useMemo(() => {
    if (urlParams.global) {
      return normalizeFiltersFromUrl(urlParams.global.filters ?? [])
    }
    return normalizeFiltersFromUrl(
      columnFilters.map(cf => cf.value).filter(isMenuFilterValue),
    )
  }, [urlParams.global, columnFilters])

  const handleMenuFiltersChange = useCallback(
    (filters: ExtendedColumnFilter<Product>[] | null) => {
      const next = filters ?? []
      // Column-widget filters (faceted, slider, date) are preserved; only the
      // menu-owned entries are rewritten
      const widgetFilters = columnFilters.filter(
        f => !isMenuFilterValue(f.value),
      )
      if (next.length === 0) {
        void setUrlParams({
          filters:
            widgetFilters.length > 0
              ? serializeColumnFiltersForUrl(widgetFilters)
              : null,
          global: null,
          page: 0,
        })
        return
      }
      const result = processFiltersForLogic(next)
      if (result.shouldUseGlobalFilter) {
        void setUrlParams({
          filters:
            widgetFilters.length > 0
              ? serializeColumnFiltersForUrl(widgetFilters)
              : null,
          global: {
            filters: serializeFiltersForUrl(
              result.processedFilters,
            ) as ExtendedColumnFilter<Product>[],
            joinOperator: result.joinOperator,
          },
          page: 0,
        })
      } else {
        void setUrlParams({
          filters: serializeColumnFiltersForUrl([
            ...widgetFilters,
            ...result.processedFilters.map(filter => ({
              id: filter.id,
              value: filter,
            })),
          ]),
          global: null,
          page: 0,
        })
      }
    },
    [columnFilters, setUrlParams],
  )

  const resetAllState = useCallback(() => {
    void setUrlParams({
      page: null,
      perPage: null,
      sort: null,
      filters: null,
      search: null,
      global: null,
      cols: null,
    })
  }, [setUrlParams])

  return (
    <div className="w-full space-y-4">
      {error && (
        <Card className="border-destructive">
          <CardContent className="flex items-center gap-2 pt-6">
            <AlertCircle className="size-5 text-destructive" />
            <div className="flex-1">
              <p className="text-sm font-medium text-destructive">
                Error loading data
              </p>
              <p className="text-xs text-muted-foreground">{error}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onPress={() => refetch()}
              isDisabled={isFetching}
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      <DataTableRoot
        data={data}
        columns={columns}
        isLoading={isLoading}
        config={{
          manualPagination: true,
          manualSorting: true,
          manualFiltering: true,
          pageCount,
        }}
        state={{
          pagination,
          sorting,
          columnFilters,
          globalFilter,
          columnVisibility,
        }}
        onPaginationChange={handlePaginationChange}
        onSortingChange={handleSortingChange}
        onColumnFiltersChange={handleColumnFiltersChange}
        onGlobalFilterChange={handleGlobalFilterChange}
        onColumnVisibilityChange={handleColumnVisibilityChange}
      >
        <DataTableToolbarSection>
          <DataTableToolbarSection className="px-0">
            <DataTableSearchFilter
              placeholder="Search products..."
              isSearching={isPlaceholderData && isFetching}
            />
            <DataTableViewMenu />
          </DataTableToolbarSection>
          {/* Facets on the left, sort/filter pushed to the right of the same
              row (ml-auto). Wraps to a new line on narrow widths. */}
          <DataTableToolbarSection className="flex-wrap px-0">
            {/* Toolbar facets read server-computed counts. dynamicCounts /
                limitToFilteredRows are off because the client holds only the
                current page — counts and narrowing come from the server. */}
            <DataTableFacetedFilter
              accessorKey="category"
              title="Category"
              options={categoryFacetOptions}
              multiple
              dynamicCounts={false}
              limitToFilteredRows={false}
            />
            <DataTableFacetedFilter
              accessorKey="brand"
              title="Brand"
              options={brandFacetOptions}
              multiple
              dynamicCounts={false}
              limitToFilteredRows={false}
            />
            <DataTableSortMenu className="ml-auto" />
            <DataTableFilterMenu
              filters={menuFilters}
              onFiltersChange={handleMenuFiltersChange}
            />
          </DataTableToolbarSection>
        </DataTableToolbarSection>
        {/* maxHeight keeps large page sizes scrollable instead of growing the page */}
        <DataTable maxHeight={500}>
          <DataTableHeader />
          <DataTableBody>
            <DataTableSkeleton rows={pagination.pageSize} />
            <DataTableEmptyBody>
              <DataTableEmptyMessage>
                <DataTableEmptyIcon>
                  <Database className="size-12" />
                </DataTableEmptyIcon>
                <DataTableEmptyTitle>No products found</DataTableEmptyTitle>
                <DataTableEmptyDescription>
                  There are no products to display at this time.
                </DataTableEmptyDescription>
              </DataTableEmptyMessage>
              <DataTableEmptyFilteredMessage>
                <DataTableEmptyIcon>
                  <SearchX className="size-12" />
                </DataTableEmptyIcon>
                <DataTableEmptyTitle>No matches found</DataTableEmptyTitle>
                <DataTableEmptyDescription>
                  Try adjusting your filters or search to find what you&apos;re
                  looking for.
                </DataTableEmptyDescription>
              </DataTableEmptyFilteredMessage>
            </DataTableEmptyBody>
          </DataTableBody>
        </DataTable>
        <DataTablePagination
          totalCount={totalCount}
          isLoading={isLoading}
          isFetching={isFetching}
        />
      </DataTableRoot>

      {/* Demo-only: the SQL a real Postgres would receive for this view */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="size-4" aria-hidden="true" />
            Generated SQL
          </CardTitle>
          <CardDescription>
            Filter, search, and sort the table — this is the statement the
            guide&apos;s Drizzle code produces for the current view (the demo
            executes it with a mocked query builder in your browser).
          </CardDescription>
          <CardAction>
            <Button variant="outline" size="sm" onPress={resetAllState}>
              Reset All State
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <pre className="overflow-auto rounded bg-muted p-2">
            {queryData?.debug.sql ?? "Loading..."}
          </pre>
          <div>
            <span className="font-medium">Params: </span>
            <code className="break-all">
              {JSON.stringify(queryData?.debug.params ?? [])}
            </code>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>
              {totalCount} matching rows, showing {data.length}
            </span>
            <span>{isFetching ? "Executing..." : "Done"}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

/**
 * Self-contained wrapper. In a real app create the QueryClient once at your
 * app root and wrap the layout with QueryClientProvider instead.
 */
export default function DrizzleNuqsTableExample() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30 * 1000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  )

  return (
    <QueryClientProvider client={queryClient}>
      <NuqsAdapter>
        <DrizzleNuqsTableContent />
      </NuqsAdapter>
    </QueryClientProvider>
  )
}
