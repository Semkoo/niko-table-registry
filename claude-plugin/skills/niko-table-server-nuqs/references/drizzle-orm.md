# Drizzle ORM: the server code

## 1. Schema

File `db/schema.ts`:

```ts
import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

export const products = pgTable("products", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  brand: text("brand").notNull(),
  price: integer("price").notNull(),
  stock: integer("stock").notNull(),
  rating: integer("rating").notNull(),
  inStock: boolean("in_stock").notNull(),
  releaseDate: timestamp("release_date").notNull(),
})
```

File `db/index.ts`:

```ts
import { drizzle } from "drizzle-orm/node-postgres"

export const db = drizzle(process.env.DATABASE_URL!)
```

## 2. Column mapping

Map the table's column ids to Drizzle columns once. Everything else stays generic:

File `server/column-map.ts`:

```ts
import type { AnyPgColumn } from "drizzle-orm/pg-core"
import { products } from "@/db/schema"

export const columnMap: Record<string, AnyPgColumn> = {
  name: products.name,
  category: products.category,
  brand: products.brand,
  price: products.price,
  stock: products.stock,
  rating: products.rating,
  inStock: products.inStock,
  releaseDate: products.releaseDate,
}

// columns the global search input scans
export const searchableColumns = [
  products.name,
  products.category,
  products.brand,
]
```

## 3. The request: same wire contract as the examples

File `server/types.ts`:

```ts
import type { ColumnFiltersState, SortingState } from "@tanstack/react-table"

export type ProductQuery = {
  page: number
  pageSize: number
  sorting: SortingState
  search:
    | string
    | {
        filters: MenuFilter[]
        joinOperator: "or" | "mixed"
        search?: string // the search text next to the rules
      }
  columnFilters: ColumnFiltersState
  /** The browser's IANA time zone: date filters match its calendar days. */
  timeZone: string
}

/** ExtendedColumnFilter as it arrives over the wire (filterId optional). */
export type MenuFilter = {
  id: string
  operator: string
  value: unknown
  joinOperator?: "and" | "or"
}
```

## 4. Filters → WHERE

`columnFilters` carries two value shapes (see the value-shape table): plain widget values, and `ExtendedColumnFilter` objects from the advanced filter menu. One function handles both:

File `server/build-where.ts`:

```ts
import {
  and,
  asc,
  between,
  desc,
  eq,
  gt,
  gte,
  ilike,
  inArray,
  isNull,
  lt,
  lte,
  ne,
  not,
  notIlike,
  notInArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm"
import type { AnyPgColumn } from "drizzle-orm/pg-core"
import { columnMap, searchableColumns } from "./column-map"
import type { MenuFilter, ProductQuery } from "./types"

/**
 * Comparison operators bind their value straight into the query. A non-scalar
 * value (an accidentally-nested object/array) would otherwise reach the
 * builder as-is: a malformed bound parameter for the driver, not a graceful
 * no-op. Guard to the shapes a column value can actually be.
 */
function isComparableScalar(value: unknown): boolean {
  return (
    value === null ||
    value instanceof Date ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  )
}

/** LIKE pattern for "contains". `%`, `_` and `\` in the text match themselves. */
function contains(text: unknown): string {
  return `%${String(text).replace(/[\\%_]/g, "\\$&")}%`
}

/** A rule with no value yet is ignored ("is empty" / "is not empty" need none). */
function hasValue(filter: MenuFilter): boolean {
  if (filter.operator === "empty" || filter.operator === "not.empty") return true
  const values = Array.isArray(filter.value) ? filter.value : [filter.value]
  return values.length > 0 && values.every(v => v !== "" && v != null)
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
  const part = (type: string) =>
    Number(parts.find(p => p.type === type)?.value)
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
  column: AnyPgColumn,
  filter: MenuFilter,
  timeZone: string,
): SQL | undefined {
  // These need no date: a saved rule may carry an empty list.
  if (filter.operator === "empty") return isNull(column)
  if (filter.operator === "not.empty") return not(isNull(column))

  const times = (Array.isArray(filter.value) ? filter.value : [filter.value]).map(Number)
  if (times.some(isNaN)) return undefined
  const first = startOfDay(times[0]!, timeZone)
  const afterFirst = startOfDay(times[0]!, timeZone, 1)
  const afterLast = startOfDay(times[times.length - 1]!, timeZone, 1)
  const onDay = and(gte(column, first), lt(column, afterFirst))!

  switch (filter.operator) {
    case "eq":
      return onDay
    case "neq":
      return not(onDay)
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
function menuFilterToSql(filter: MenuFilter, timeZone: string): SQL | undefined {
  const column = columnMap[filter.id]
  if (!column || !hasValue(filter)) return undefined
  if (filter.id === "releaseDate")
    return menuDateFilterToSql(column, filter, timeZone)
  const value = filter.value

  switch (filter.operator) {
    case "ilike":
      return ilike(column, contains(value))
    case "not.ilike":
      return notIlike(column, contains(value))
    case "eq":
      return isComparableScalar(value) ? eq(column, value) : undefined
    case "neq":
      return isComparableScalar(value) ? ne(column, value) : undefined
    case "gt":
      return isComparableScalar(value) ? gt(column, value) : undefined
    case "gte":
      return isComparableScalar(value) ? gte(column, value) : undefined
    case "lt":
      return isComparableScalar(value) ? lt(column, value) : undefined
    case "lte":
      return isComparableScalar(value) ? lte(column, value) : undefined
    case "between":
      return Array.isArray(value) && value.length === 2
        ? between(column, value[0], value[1])
        : undefined
    case "in":
      return Array.isArray(value) ? inArray(column, value) : undefined
    case "not.in":
      return Array.isArray(value) ? notInArray(column, value) : undefined
    case "empty":
      return or(isNull(column), eq(column, ""))
    case "not.empty":
      return not(or(isNull(column), eq(column, ""))!)
    default:
      return undefined
  }
}

/** One columnFilters entry (widget value OR menu filter) → SQL condition. */
function columnFilterToSql(
  id: string,
  value: unknown,
  timeZone: string,
): SQL | undefined {
  // advanced filter menu entries carry an `operator`
  if (
    value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    "operator" in value
  ) {
    return menuFilterToSql(value as MenuFilter, timeZone)
  }

  const column = columnMap[id]
  if (!column || value == null || value === "") return undefined

  // single date filter: bare ms timestamp → match its whole calendar day
  if (typeof value === "number" && id === "releaseDate") {
    return and(
      gte(column, startOfDay(value, timeZone)),
      lt(column, startOfDay(value, timeZone, 1)),
    )
  }

  // [from, to] from the date-range picker: whole days, both ends kept
  // (null = open-ended)
  if (Array.isArray(value) && value.length === 2 && id === "releaseDate") {
    const [from, to] = value.map(v => (v == null || v === "" ? NaN : Number(v)))
    return and(
      isNaN(from!) ? undefined : gte(column, startOfDay(from!, timeZone)),
      isNaN(to!) ? undefined : lt(column, startOfDay(to!, timeZone, 1)),
    )
  }

  // [min, max] tuple from slider filters (null = open-ended)
  if (
    Array.isArray(value) &&
    value.length === 2 &&
    !value.every(v => typeof v === "string")
  ) {
    const [min, max] = value as [unknown, unknown]
    const lo = min == null ? undefined : toColumnValue(id, min)
    const hi = max == null ? undefined : toColumnValue(id, max)
    if (lo != null && hi != null) return between(column, lo, hi)
    if (lo != null) return gte(column, lo)
    if (hi != null) return lte(column, hi)
    return undefined
  }

  // string[] from faceted multi-select
  if (Array.isArray(value)) {
    return value.length > 0 ? inArray(column, value) : undefined
  }

  if (typeof value === "boolean") return eq(column, value)

  return ilike(column, contains(value))
}

/** Timestamp columns receive Date objects; everything else passes through. */
function toColumnValue(id: string, value: unknown): unknown {
  return id === "releaseDate" ? new Date(Number(value)) : value
}

/**
 * All conditions for a query. `excludeColumnId` powers facet computation:
 * a column's facet is computed under every filter EXCEPT its own.
 */
export function buildWhere(
  query: ProductQuery,
  excludeColumnId?: string,
): SQL | undefined {
  const conditions: (SQL | undefined)[] = []

  // global text search across the searchable columns
  // (next to the OR rules when there are any)
  const text =
    typeof query.search === "string" ? query.search : query.search.search
  const term = text?.trim()
  if (term) {
    conditions.push(or(...searchableColumns.map(c => ilike(c, contains(term)))))
  }

  // OR / MIXED logic from the advanced filter menu (rides in `search`).
  // AND binds tighter than OR, as in SQL: "A AND B OR C" is "(A AND B) OR C".
  // Skip rules with no value, split the rest at each OR, AND each group.
  if (typeof query.search === "object" && "filters" in query.search) {
    const groups: MenuFilter[][] = []
    const allOr = query.search.joinOperator === "or" // ORs every rule
    for (const filter of query.search.filters.filter(hasValue)) {
      if (groups.length === 0 || allOr || filter.joinOperator === "or") {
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

  const defined = conditions.filter(Boolean) as SQL[]
  return defined.length > 0 ? and(...defined) : undefined
}

/** query.sorting → ORDER BY. */
export function buildOrderBy(query: ProductQuery): SQL[] {
  return query.sorting
    .filter(s => columnMap[s.id])
    .map(s => (s.desc ? desc(columnMap[s.id]) : asc(columnMap[s.id])))
}
```

> **Serialization note:** date filters send **millisecond timestamps** (numbers), which survive JSON. For `timestamp` columns, convert them to `Date` at the boundary (`toColumnValue`).

> **Time zones:** a picked day is a calendar day where the user is, and the server may run in another zone. The request carries the browser's zone (`timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone`), and `startOfDay` finds that zone's midnights, so "is Mar 8" covers the whole of Mar 8 even on a 23-hour or 25-hour day.

## 5. Facets: grouped counts with the column's own filter excluded

File `server/facets.ts`:

```ts
import { count, max, min } from "drizzle-orm"
import { db } from "@/db"
import { products } from "@/db/schema"
import { buildWhere } from "./build-where"
import { columnMap } from "./column-map"
import type { ProductQuery } from "./types"

const FACET_SELECT_COLUMNS = ["category", "brand"] as const
const FACET_RANGE_COLUMNS = ["price"] as const

export async function computeFacets(query: ProductQuery) {
  const select: Record<string, Array<{ value: string; count: number }>> = {}
  const range: Record<string, [number, number]> = {}

  await Promise.all([
    ...FACET_SELECT_COLUMNS.map(async col => {
      const rows = await db
        .select({ value: columnMap[col], count: count() })
        .from(products)
        .where(buildWhere(query, col)) // own filter excluded
        .groupBy(columnMap[col])
        .orderBy(columnMap[col])
      select[col] = rows.map(r => ({
        value: String(r.value),
        count: Number(r.count),
      }))
    }),
    ...FACET_RANGE_COLUMNS.map(async col => {
      const [row] = await db
        .select({ min: min(columnMap[col]), max: max(columnMap[col]) })
        .from(products)
        .where(buildWhere(query, col))
      if (row?.min != null && row?.max != null) {
        range[col] = [Number(row.min), Number(row.max)]
      }
    }),
  ])

  return { select, range }
}
```

## 6. The API route

File `app/api/products/route.ts (Next.js App Router)`:

```ts
import { count } from "drizzle-orm"
import { db } from "@/db"
import { products } from "@/db/schema"
import { buildOrderBy, buildWhere } from "@/server/build-where"
import { computeFacets } from "@/server/facets"
import type { ProductQuery } from "@/server/types"

export async function POST(request: Request) {
  const query = (await request.json()) as ProductQuery
  const where = buildWhere(query)

  const [data, [{ total }], facets] = await Promise.all([
    db
      .select()
      .from(products)
      .where(where)
      .orderBy(...buildOrderBy(query))
      .limit(query.pageSize)
      .offset(query.page * query.pageSize),
    db.select({ total: count() }).from(products).where(where),
    computeFacets(query),
  ])

  return Response.json({ data, total: Number(total), facets })
}
```

In production, validate `query` before you trust it (zod works well):

- Cap `pageSize`.
- Allowlist the sortable and filterable column ids. The `columnMap` lookup already drops unknown ids.
- Check `timeZone` is a real zone (`Intl.supportedValuesOf("timeZone")`); an unknown one makes `Intl.DateTimeFormat` throw.

## 7. Point the example at it

In the Server-Side Table example, delete the `MOCK SERVER` section. Replace `fetchProducts` with:

```tsx
async function fetchProducts(query: ProductQuery): Promise<ProductQueryResult> {
  const res = await fetch("/api/products", {
    method: "POST",
    // date filters match calendar days in the user's time zone
    body: JSON.stringify({
      ...query,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    }),
  })
  if (!res.ok) throw new Error("Failed to fetch products")
  const result = await res.json()
  return {
    ...result,
    // timestamps come back as ISO strings: revive them for the Date cells
    data: result.data.map((p: Product) => ({
      ...p,
      releaseDate: new Date(p.releaseDate),
    })),
  }
}
```

Everything else (columns, toolbar, facets) already works with this response.
