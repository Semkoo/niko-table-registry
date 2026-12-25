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
  type AnyPgColumn,
  type SQL,
} from "./mock-drizzle"
import { columnMap, searchableColumns } from "./column-map"
import type { MenuFilter, ProductQuery } from "./types"

/** What a comparison can take. A list or an object would break the query. */
function isComparableScalar(value: unknown): boolean {
  return (
    value === null ||
    value instanceof Date ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  )
}

/** `ILIKE` and `""` are errors on a number. */
function isText(column: AnyPgColumn): boolean {
  return searchableColumns.includes(column)
}

/** LIKE pattern for "contains". `%`, `_` and `\` in the text match themselves. */
function contains(text: unknown): string {
  return `%${String(text).replace(/[\\%_]/g, "\\$&")}%`
}

/** A rule with no value yet is ignored ("is empty" / "is not empty" need none). */
function hasValue(filter: MenuFilter): boolean {
  if (filter.operator === "empty" || filter.operator === "not.empty")
    return true
  const values = Array.isArray(filter.value) ? filter.value : [filter.value]
  return values.length > 0 && values.every(v => v !== "" && v != null)
}

/** A timestamp from the browser. `NaN` when it is not one. */
function toTime(value: unknown): number {
  return value == null || value === "" ? NaN : new Date(Number(value)).getTime()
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

  const column = columnMap[id]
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

  return isText(column) ? ilike(column, contains(value)) : undefined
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
    const column = columnMap[id]
    return column ? [isDown ? desc(column) : asc(column)] : []
  })
}
