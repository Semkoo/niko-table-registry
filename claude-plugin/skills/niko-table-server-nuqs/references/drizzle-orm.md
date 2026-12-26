# Drizzle ORM: the server code

## 1. Schema

File `db/schema.ts`:

```ts
import {
  boolean,
  doublePrecision,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core"

export const products = pgTable("products", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  brand: text("brand").notNull(),
  // Not `integer`: a filter can ask for "more than 4.5", which it refuses.
  price: doublePrecision("price").notNull(),
  stock: doublePrecision("stock").notNull(),
  rating: doublePrecision("rating").notNull(),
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

const columnMap: Record<string, AnyPgColumn> = {
  name: products.name,
  category: products.category,
  brand: products.brand,
  price: products.price,
  stock: products.stock,
  rating: products.rating,
  inStock: products.inStock,
  releaseDate: products.releaseDate,
}

export function findColumn(id: string): AnyPgColumn | undefined {
  // `hasOwn`: every object has a `constructor`, and an id can come from a link.
  return Object.hasOwn(columnMap, id) ? columnMap[id] : undefined
}

// columns the global search input scans
export const searchableColumns: AnyPgColumn[] = [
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
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  notIlike,
  notInArray,
  or,
  type SQL,
} from "drizzle-orm"
import type { AnyPgColumn } from "drizzle-orm/pg-core"
import { findColumn, searchableColumns } from "./column-map"
import type { MenuFilter, ProductQuery } from "./types"

/** `ILIKE` and `""` are errors on a number. */
function isText(column: AnyPgColumn): boolean {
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
function toColumnValue(column: AnyPgColumn, value: unknown): unknown {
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

function toColumnValues(column: AnyPgColumn, values: unknown): unknown[] {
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
  column: AnyPgColumn,
  filter: MenuFilter,
  timeZone: string,
): SQL | undefined {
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
): SQL | undefined {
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
      if (filter.id !== excludeColumnId) groups.at(-1)?.push(filter)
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
export function buildOrderBy(query: ProductQuery) {
  return query.sorting.flatMap(({ id, desc: isDown }) => {
    const column = findColumn(id)
    return column ? [isDown ? desc(column) : asc(column)] : []
  })
}
```

> **Serialization note:** date filters send **millisecond timestamps** (numbers), which survive JSON. For `timestamp` columns, `startOfDay` turns them into a `Date`.

> **Time zones:** a picked day is a calendar day where the user is, and the server may run in another zone. The request carries the browser's zone (`timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone`), and `startOfDay` finds that zone's midnights, so "is Mar 8" covers the whole of Mar 8 even on a 23-hour or 25-hour day.

## 5. Facets: grouped counts with the column's own filter excluded

File `server/facets.ts`:

```ts
import { count, max, min } from "drizzle-orm"
import { db } from "@/db"
import { products } from "@/db/schema"
import { buildWhere } from "./build-where"
import type { ProductQuery } from "./types"

const FACET_SELECT_COLUMNS = ["category", "brand"] as const
const FACET_RANGE_COLUMNS = ["price"] as const

export async function computeFacets(query: ProductQuery) {
  const select: Record<string, Array<{ value: string; count: number }>> = {}
  const range: Record<string, [number, number]> = {}

  await Promise.all([
    ...FACET_SELECT_COLUMNS.map(async col => {
      const rows = await db
        .select({ value: products[col], count: count() })
        .from(products)
        .where(buildWhere(query, col)) // own filter excluded
        .groupBy(products[col])
        .orderBy(products[col])
      select[col] = rows.map(r => ({
        value: String(r.value),
        count: Number(r.count),
      }))
    }),
    ...FACET_RANGE_COLUMNS.map(async col => {
      const [row] = await db
        .select({ min: min(products[col]), max: max(products[col]) })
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
import { asc, count } from "drizzle-orm"
import { db } from "@/db"
import { products } from "@/db/schema"
import { buildOrderBy, buildWhere } from "@/server/build-where"
import { computeFacets } from "@/server/facets"
import type { ProductQuery } from "@/server/types"

/** A whole number between `min` and `max`, whatever was sent. */
const whole = (value: unknown, min: number, max: number) =>
  Math.min(Math.max(Math.trunc(Number(value)) || min, min), max)

export async function POST(request: Request) {
  const query = (await request.json()) as ProductQuery
  const where = buildWhere(query)
  const pageSize = whole(query.pageSize, 1, 100)
  const page = whole(query.page, 0, 1_000_000)

  const [data, [{ total }], facets] = await Promise.all([
    db
      .select()
      .from(products)
      .where(where)
      // The id last: rows with the same price keep their order on every page.
      .orderBy(...buildOrderBy(query), asc(products.id))
      .limit(pageSize)
      .offset(page * pageSize),
    db.select({ total: count() }).from(products).where(where),
    computeFacets(query),
  ])

  return Response.json({ data, total: Number(total), facets })
}
```

The code above keeps the page and its size in bounds. It leaves out unknown column ids, and values that do not fit their column. Anyone can edit a link, so in production also validate `query` before you trust it (zod works well):

- Check the shape of `sorting`, `search` and `columnFilters`.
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
