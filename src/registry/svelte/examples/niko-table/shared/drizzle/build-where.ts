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
} from "./mock-drizzle.js"
import { findColumn, searchableColumns } from "./column-map.js"
import type { MenuFilter, ProductQuery } from "./types.js"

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
  // Dates are compared by the day, in the two functions that know the zone.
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

const DAY = 86_400_000

/**
 * The start of the calendar day `time` falls on in the user's `timeZone`,
 * `days` days later. Calendar days, not 24 hours: a day is 23 or 25 hours when
 * the clocks change.
 */
function startOfDay(time: number, timeZone: string, days = 0): Date {
  const clock = new Date(time + zoneOffset(time, timeZone))
  const midnight = Date.UTC(
    clock.getUTCFullYear(),
    clock.getUTCMonth(),
    clock.getUTCDate() + days,
  )
  // With the clock of the day before, and of the day after. The first that is
  // not still the day before: some clocks change at midnight itself.
  const starts = [-DAY, DAY]
    .map(near => midnight - zoneOffset(midnight + near, timeZone))
    .sort((a, b) => a - b)
  const start = starts.find(at => at + zoneOffset(at, timeZone) >= midnight)
  return new Date(start ?? midnight)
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
