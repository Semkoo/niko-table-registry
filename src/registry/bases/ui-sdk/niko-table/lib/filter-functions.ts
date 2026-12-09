/**
 * niko-table — created by Semir N. (Semkoo, https://github.com/Semkoo) with AI assistance.
 *
 * Before reporting anything: please check the changelog first.
 *  - In-repo: ./CHANGELOG.md
 *  - Docs site: https://niko-table.com/changelog
 *
 * Found a bug or have a fix? Open an issue or PR on GitHub so other
 * users (and future LLMs reading this code) benefit:
 * https://github.com/Semkoo/niko-table-registry
 */

import type { FilterFn, RowData, TableFeatures } from "@tanstack/react-table"
import type { ExtendedColumnFilter, FilterOperator } from "../types"
import { JOIN_OPERATORS, FILTER_OPERATORS, FILTER_VARIANTS } from "./constants"
import { cleanNumber } from "./slider-range"
import { getValidFilters, isValidFilter } from "./data-table"

// Lets this file type-check in projects without @types/node (e.g. a default Vite app); bundlers still inline NODE_ENV.
declare const process: { env: { NODE_ENV?: string } }

/**
 * Feature-agnostic filter fn typing for shared Niko filter helpers: these only
 * read the row, so they stay assignable whatever feature set a table registers.
 */
type AnyFilterFn<TData extends RowData = RowData> = FilterFn<
  TableFeatures,
  TData
>

// ============================================================================
// Regex Cache for Performance
// ============================================================================

// LRU-style regex cache. At 1k rows × 10 cols, naive `new RegExp` per cell
// burns 100-500ms per keystroke; reuse drops it to 5-20ms.
const regexCache = new Map<string, RegExp>()
const MAX_REGEX_CACHE_SIZE = 100

// Module-scoped guard so the RELATIVE-not-implemented warning fires once,
// not once per row × filter (would emit thousands of lines).
let hasLoggedRelativeFilterWarning = false

// LRU-evicted regex cache lookup.
function getOrCreateRegex(pattern: string, flags: string): RegExp {
  const key = `${pattern}:${flags}`

  if (regexCache.has(key)) {
    const cachedRegex = regexCache.get(key)
    if (cachedRegex !== undefined) {
      return cachedRegex
    }
  }

  // Limit cache size to prevent memory leaks
  if (regexCache.size >= MAX_REGEX_CACHE_SIZE) {
    const firstKey = regexCache.keys().next().value
    if (firstKey !== undefined) {
      regexCache.delete(firstKey)
    }
  }

  try {
    const regex = new RegExp(pattern, flags)
    regexCache.set(key, regex)
    return regex
  } catch {
    // Return a regex that matches nothing if pattern is invalid
    const fallbackRegex = /(?!)/
    regexCache.set(key, fallbackRegex)
    return fallbackRegex
  }
}

/** True for a filter rule object (`{ operator, value, ... }`), with or without a value. */
function isFilterRule(value: unknown): value is ExtendedColumnFilter<RowData> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Boolean((value as { operator?: unknown }).operator)
  )
}

/**
 * The rules of a `globalFilter` object that have a value, worked out once per
 * rule list rather than once per row.
 */
const validRulesCache = new WeakMap<
  ExtendedColumnFilter<RowData>[],
  ExtendedColumnFilter<RowData>[]
>()
function validRules(
  rules: ExtendedColumnFilter<RowData>[],
): ExtendedColumnFilter<RowData>[] {
  let valid = validRulesCache.get(rules)
  if (!valid) {
    valid = getValidFilters(rules)
    validRulesCache.set(rules, valid)
  }
  return valid
}

/**
 * Custom filter function that handles our extended filter operators
 */
export const extendedFilter: AnyFilterFn = (
  row,
  columnId,
  filterValue,
  _addMeta,
) => {
  // If no filter value, show all rows
  if (!filterValue) return true

  // Handle our extended filter format
  // A rule is told by its operator; one without a value filters nothing.
  if (isFilterRule(filterValue)) {
    const filter = filterValue as ExtendedColumnFilter<RowData>
    if (!isValidFilter(filter)) return true
    return applyFilter(filter, row.getValue(columnId))
  }

  // Handle raw array filter values
  if (Array.isArray(filterValue)) {
    const cellValue = row.getValue(columnId)
    if (cellValue == null) return false

    // Handle numeric range arrays [min, max] from slider filters
    // Check if both values are numbers - if so, treat as range
    if (
      filterValue.length === 2 &&
      typeof filterValue[0] === "number" &&
      typeof filterValue[1] === "number"
    ) {
      const [min, max] = filterValue
      const value = Number(cellValue)
      if (isNaN(value)) return false
      return value >= min && value <= max
    }

    // Handle string arrays (from TableFacetedFilter with multiple selection)
    // When filterValue is an array like ["electronics", "clothing"], check if cell value is in the array

    // Case-insensitive comparison for strings
    if (typeof cellValue === "string") {
      const cellLower = cellValue.toLowerCase()
      return filterValue.some(val =>
        typeof val === "string"
          ? val.toLowerCase() === cellLower
          : String(val) === cellValue,
      )
    }
    // For non-string types, convert to string for comparison
    return filterValue.some(val => String(val) === String(cellValue))
  }

  // Fallback to default string contains behavior for simple values
  const cellValue = row.getValue(columnId)
  if (cellValue == null) return false

  try {
    const cellStr = String(cellValue).toLowerCase()
    const filterStr = String(filterValue).toLowerCase()
    const escapedFilter = filterStr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    const regex = getOrCreateRegex(escapedFilter, "i") // ✅ Use cached regex
    return regex.test(cellStr)
  } catch {
    return String(cellValue)
      .toLowerCase()
      .includes(String(filterValue).toLowerCase())
  }
}

/**
 * Global filter with operator precedence. Supports plain string search,
 * pure OR, and mixed AND/OR (AND has higher precedence than OR — splits
 * filters into OR-separated AND-groups).
 */
/**
 * Whether a `globalFilter` value represents a search the reader actually made.
 *
 * A whitespace-only string does not: it is invisible in the search input, so
 * treating it as active makes the UI insist something is filtered while showing
 * nothing that could be. The advanced filter payload is an object and always
 * counts.
 */
export function isGlobalFilterActive(value: unknown): boolean {
  if (typeof value === "string") return value.trim().length > 0
  return Boolean(value)
}

/**
 * TanStack calls the global filter once per globally filterable column of a
 * row, in column order, until one returns true. Ours checks the whole row on
 * every call, so a row that matches nothing was checked columns x cells times
 * (10s per keystroke at 500k rows x 11 columns). The last row's answer is
 * reused for the rest of that row's calls; a call for the first column again
 * means a new filter pass, so it always recomputes. The memo lives for one
 * synchronous filter pass only: it is dropped on the next microtask.
 */
let lastGlobalMatch: {
  row: unknown
  filterValue: unknown
  firstColumnId: string
  result: boolean
} | null = null

export const globalFilter: AnyFilterFn = (
  row,
  columnId,
  filterValue,
  addMeta,
) => {
  const last = lastGlobalMatch
  if (
    last &&
    last.row === row &&
    last.filterValue === filterValue &&
    last.firstColumnId !== columnId
  )
    return last.result
  const result = matchesGlobalFilter(row, columnId, filterValue, addMeta)
  if (!last) queueMicrotask(() => (lastGlobalMatch = null))
  lastGlobalMatch = { row, filterValue, firstColumnId: columnId, result }
  return result
}

const matchesGlobalFilter: AnyFilterFn = (
  row,
  _columnId,
  filterValue,
  _addMeta,
) => {
  // If no filter value, show all rows
  if (!filterValue) return true

  // Check if this is a complex filter object (from filter menu)
  if (
    typeof filterValue === "object" &&
    filterValue.filters &&
    Array.isArray(filterValue.filters)
  ) {
    // Rows with no value yet are ignored, as if they weren't there.
    const filters = validRules(
      filterValue.filters as ExtendedColumnFilter<RowData>[],
    )
    if (filters.length === 0) return true

    // Handle different join operator modes
    if (filterValue.joinOperator === "or") {
      // Pure OR logic: at least one filter must match
      return filters.some((filter: ExtendedColumnFilter<RowData>) => {
        return applyFilter(filter, row.getValue(filter.id))
      })
    } else if (filterValue.joinOperator === JOIN_OPERATORS.MIXED) {
      // Mixed logic: process with proper operator precedence (AND before OR)
      if (filters.length === 1) {
        const filter = filters[0]!
        return applyFilter(filter, row.getValue(filter.id))
      }

      // Apply mathematical precedence: AND has higher precedence than OR
      // Split filters into OR-separated groups, then AND within each group
      const orGroups: (typeof filters)[] = []
      let currentAndGroup: typeof filters = []

      // Add first filter to the first AND group
      currentAndGroup.push(filters[0])

      // Process remaining filters
      for (let i = 1; i < filters.length; i++) {
        const filter = filters[i]

        if (filter.joinOperator === JOIN_OPERATORS.OR) {
          // OR breaks the current AND group, start a new one
          orGroups.push(currentAndGroup)
          currentAndGroup = [filter]
        } else {
          // AND continues the current group
          currentAndGroup.push(filter)
        }
      }

      // Add the last group
      orGroups.push(currentAndGroup)

      // Evaluate each OR group (AND logic within each group)
      const groupResults = orGroups.map(andGroup => {
        return andGroup.every((filter: ExtendedColumnFilter<RowData>) => {
          return applyFilter(filter, row.getValue(filter.id))
        })
      })

      // OR all group results together
      return groupResults.some(result => result)
    }

    // Default to AND logic for other cases
    return filters.every((filter: ExtendedColumnFilter<RowData>) => {
      return applyFilter(filter, row.getValue(filter.id))
    })
  }

  // Regular global search (string search across all columns).
  //
  // Trimmed BEFORE the pattern is built, not merely to decide whether to
  // search. A trailing space is invisible in the input, but the pattern would
  // become /bob /i — matching only where a space actually follows — so the
  // reader gets an empty table and nothing on screen explains why.
  const searchValue = String(filterValue).trim().toLowerCase()

  // Whitespace-only: nothing was really searched for, so nothing is filtered.
  if (searchValue === "") return true

  // Search across all columns that have filtering enabled. Read values by
  // column, not through `row.getAllCells()`: that builds and keeps a cell
  // object per column on every row searched (~500MB at 500k rows x 11).
  return row.table.getAllLeafColumns().some(column => {
    // Skip columns that have filtering disabled
    if (column.getCanFilter() === false) return false

    const cellValue = row.getValue(column.id)

    // Skip null/undefined values
    if (cellValue == null) return false

    // Both sides lowercased: a plain substring test (an escaped literal
    // regex per cell did the same work far slower).
    return String(cellValue).toLowerCase().includes(searchValue)
  })
}

/**
 * Apply filter operator to a cell value
 */
function applyFilterOperator(
  cellValue: string | number | boolean | null | undefined | readonly unknown[],
  operator: FilterOperator,
  filterValue: string | number | boolean | null | undefined | string[],
): boolean {
  // Handle null/undefined cell values. An empty cell is "not X" for every X,
  // so the negative operators keep it.
  if (cellValue == null) {
    switch (operator) {
      case FILTER_OPERATORS.EMPTY:
      case FILTER_OPERATORS.NEQ:
      case FILTER_OPERATORS.NOT_IN:
      case FILTER_OPERATORS.NOT_ILIKE:
        return true
      default:
        return false
    }
  }

  // Array cells (tags): the faceted options list each value on its own, so
  // "is" / "has any of" match when ANY value matches, and the negative
  // operators match when NONE does.
  if (Array.isArray(cellValue)) {
    const anyMatches = (op: FilterOperator) =>
      cellValue.some(v =>
        applyFilterOperator(
          v as string | number | boolean | null | undefined,
          op,
          filterValue,
        ),
      )
    switch (operator) {
      case FILTER_OPERATORS.EQ:
      case FILTER_OPERATORS.IN:
        return anyMatches(operator)
      case FILTER_OPERATORS.NEQ:
        return !anyMatches(FILTER_OPERATORS.EQ)
      case FILTER_OPERATORS.NOT_IN:
        return !anyMatches(FILTER_OPERATORS.IN)
      case FILTER_OPERATORS.EMPTY:
        return cellValue.length === 0
      case FILTER_OPERATORS.NOT_EMPTY:
        return cellValue.length > 0
    }
  }

  // Convert cell value to string for text operations
  const cellStr = String(cellValue).toLowerCase()
  const filterStr = String(filterValue).toLowerCase()

  switch (operator) {
    // Text operators
    case FILTER_OPERATORS.ILIKE:
      try {
        // Escape special regex characters in the filter string
        const escapedFilter = filterStr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        const regex = getOrCreateRegex(escapedFilter, "i") // ✅ Use cached regex
        return regex.test(cellStr)
      } catch {
        // Fallback to simple includes if regex fails
        return cellStr.includes(filterStr)
      }

    case FILTER_OPERATORS.NOT_ILIKE:
      try {
        // Escape special regex characters in the filter string
        const escapedFilter = filterStr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        const regex = getOrCreateRegex(escapedFilter, "i") // ✅ Use cached regex
        return !regex.test(cellStr)
      } catch {
        // Fallback to simple includes if regex fails
        return !cellStr.includes(filterStr)
      }

    case FILTER_OPERATORS.EQ:
      // Case-insensitive comparison for strings
      if (typeof cellValue === "string" && typeof filterValue === "string") {
        return cellStr === filterStr
      }
      // Boolean comparison - convert boolean to string for comparison with string filter values
      // This handles cases where cellValue is boolean (true/false) and filterValue is string ("true"/"false")
      if (typeof cellValue === "boolean") {
        const cellBoolStr = String(cellValue)
        return cellBoolStr === String(filterValue)
      }
      if (typeof filterValue === "boolean") {
        const filterBoolStr = String(filterValue)
        return filterBoolStr === String(cellValue)
      }
      // Date comparison - check if cellValue is a Date object
      if (
        typeof cellValue === "object" &&
        cellValue !== null &&
        "getTime" in cellValue
      ) {
        const dateCell = (cellValue as { getTime: () => number }).getTime()
        const dateFilter = Number(filterValue)
        // For date equality, compare dates at day level (midnight to midnight)
        if (!isNaN(dateCell) && !isNaN(dateFilter)) {
          const cellDate = new Date(dateCell).setHours(0, 0, 0, 0)
          const filterDate = new Date(dateFilter).setHours(0, 0, 0, 0)
          return cellDate === filterDate
        }
      }
      // Numeric comparison - convert both to numbers
      if (typeof cellValue === "number" || typeof filterValue === "number") {
        const numCell = Number(cellValue)
        const numFilter = Number(filterValue)
        // Check for valid numbers before comparing
        if (!isNaN(numCell) && !isNaN(numFilter)) {
          return numCell === numFilter
        }
      }
      return cellValue === filterValue

    case FILTER_OPERATORS.NEQ:
      // Case-insensitive comparison for strings
      if (typeof cellValue === "string" && typeof filterValue === "string") {
        return cellStr !== filterStr
      }
      // Date comparison - check if cellValue is a Date object
      if (
        typeof cellValue === "object" &&
        cellValue !== null &&
        "getTime" in cellValue
      ) {
        const dateCell = (cellValue as { getTime: () => number }).getTime()
        const dateFilter = Number(filterValue)
        // For date inequality, compare dates at day level (midnight to midnight)
        if (!isNaN(dateCell) && !isNaN(dateFilter)) {
          const cellDate = new Date(dateCell).setHours(0, 0, 0, 0)
          const filterDate = new Date(dateFilter).setHours(0, 0, 0, 0)
          return cellDate !== filterDate
        }
      }
      // Numeric comparison - convert both to numbers
      if (typeof cellValue === "number" || typeof filterValue === "number") {
        const numCell = Number(cellValue)
        const numFilter = Number(filterValue)
        // Check for valid numbers before comparing
        if (!isNaN(numCell) && !isNaN(numFilter)) {
          return numCell !== numFilter
        }
      }
      return cellValue !== filterValue

    case FILTER_OPERATORS.EMPTY:
      // Check for empty strings and whitespace-only strings
      if (typeof cellValue === "string") {
        return cellValue.trim() === ""
      }
      return cellValue == null

    case FILTER_OPERATORS.NOT_EMPTY:
      // Check for non-empty strings (excluding whitespace-only)
      if (typeof cellValue === "string") {
        return cellValue.trim() !== ""
      }
      return cellValue != null

    // Numeric operators
    case FILTER_OPERATORS.LT: {
      const numCell = Number(cellValue)
      const numFilter = Number(filterValue)
      // Check for valid numbers (NaN would make comparison false)
      if (isNaN(numCell) || isNaN(numFilter)) return false
      return numCell < numFilter
    }

    case FILTER_OPERATORS.LTE: {
      const numCell = Number(cellValue)
      const numFilter = Number(filterValue)
      if (isNaN(numCell) || isNaN(numFilter)) return false
      return numCell <= numFilter
    }

    case FILTER_OPERATORS.GT: {
      const numCell = Number(cellValue)
      const numFilter = Number(filterValue)
      if (isNaN(numCell) || isNaN(numFilter)) return false
      return numCell > numFilter
    }

    case FILTER_OPERATORS.GTE: {
      const numCell = Number(cellValue)
      const numFilter = Number(filterValue)
      if (isNaN(numCell) || isNaN(numFilter)) return false
      return numCell >= numFilter
    }

    case FILTER_OPERATORS.BETWEEN:
      if (Array.isArray(filterValue) && filterValue.length === 2) {
        const [min, max] = filterValue
        const numValue = Number(cellValue)
        const numMin = Number(min)
        const numMax = Number(max)
        // Validate all numbers are valid
        if (isNaN(numValue) || isNaN(numMin) || isNaN(numMax)) return false
        return numValue >= numMin && numValue <= numMax
      }
      return false

    // Array operators
    case FILTER_OPERATORS.IN:
      if (Array.isArray(filterValue)) {
        // Handle case-insensitive string comparison
        if (typeof cellValue === "string") {
          const cellLower = cellValue.toLowerCase()
          return filterValue.some(val =>
            typeof val === "string"
              ? val.toLowerCase() === cellLower
              : val === cellValue,
          )
        }
        // For non-string types, convert to string for comparison
        return filterValue.some(val => String(val) === String(cellValue))
      }
      return false

    case FILTER_OPERATORS.NOT_IN:
      if (Array.isArray(filterValue)) {
        // Handle case-insensitive string comparison
        if (typeof cellValue === "string") {
          const cellLower = cellValue.toLowerCase()
          return !filterValue.some(val =>
            typeof val === "string"
              ? val.toLowerCase() === cellLower
              : val === cellValue,
          )
        }
        // For non-string types, convert to string for comparison
        return !filterValue.some(val => String(val) === String(cellValue))
      }
      return true

    // Date operators (basic implementation)
    case FILTER_OPERATORS.RELATIVE:
      // Not implemented — throw in dev (loud), return no matches in prod
      // (safer than silently passing every row).
      if (process.env.NODE_ENV !== "production") {
        throw new Error(
          "FILTER_OPERATORS.RELATIVE is not yet implemented. Either remove the 'Is relative to today' option from the date filter UI or implement this case.",
        )
      }
      if (!hasLoggedRelativeFilterWarning) {
        hasLoggedRelativeFilterWarning = true
        console.error(
          "FILTER_OPERATORS.RELATIVE is not yet implemented — returning no matches in production to avoid silently passing all rows.",
        )
      }
      return false

    default:
      // Fallback to contains behavior using regex
      try {
        const escapedFilter = filterStr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        const regex = getOrCreateRegex(escapedFilter, "i") // ✅ Use cached regex
        return regex.test(cellStr)
      } catch {
        return cellStr.includes(filterStr)
      }
  }
}

/**
 * A cell or filter value as a timestamp, or NaN. Accepts a Date, a number, a
 * numeric string (what the date pickers store) or a date string. A bare
 * "YYYY-MM-DD" is read as a local date, like the calendar, not UTC midnight.
 */
function toTimestamp(value: unknown): number {
  if (value instanceof Date) return value.getTime()
  if (typeof value === "number") return value
  if (typeof value !== "string" || value.trim() === "") return NaN
  if (/^-?\d+$/.test(value)) return Number(value)
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (ymd) return new Date(+ymd[1]!, +ymd[2]! - 1, +ymd[3]!).getTime()
  return Date.parse(value)
}

/** Local midnight of a timestamp (NaN stays NaN). */
function startOfDay(timestamp: number): number {
  return isNaN(timestamp) ? NaN : new Date(timestamp).setHours(0, 0, 0, 0)
}

/**
 * Apply one filter row to a cell. Date filters compare whole days: the
 * calendar picks local midnight while cells usually carry a time, so "on or
 * before Jul 10" must keep a Jul 10 noon row, and "after Jul 10" must not.
 */
function applyFilter(
  filter: ExtendedColumnFilter<RowData>,
  cellValue: unknown,
  isDate = filter.variant === FILTER_VARIANTS.DATE ||
    filter.variant === FILTER_VARIANTS.DATE_RANGE,
): boolean {
  const needsValue =
    filter.operator !== FILTER_OPERATORS.EMPTY &&
    filter.operator !== FILTER_OPERATORS.NOT_EMPTY
  if (
    isDate &&
    needsValue &&
    typeof cellValue === "string" &&
    cellValue.trim() === ""
  ) {
    // A blank date is an empty cell, like null: only negative operators keep it.
    return (
      filter.operator === FILTER_OPERATORS.NEQ ||
      filter.operator === FILTER_OPERATORS.NOT_IN ||
      filter.operator === FILTER_OPERATORS.NOT_ILIKE
    )
  }
  if (isDate && needsValue && cellValue != null) {
    const day = startOfDay(toTimestamp(cellValue))
    if (isNaN(day)) return false
    const days = Array.isArray(filter.value)
      ? filter.value.map(v => String(startOfDay(toTimestamp(v))))
      : startOfDay(toTimestamp(filter.value))
    return applyFilterOperator(day, filter.operator, days)
  }
  return applyFilterOperator(
    cellValue as string | number | boolean | null | undefined,
    filter.operator,
    filter.value as string | number | boolean | null | undefined | string[],
  )
}

/**
 * Filter function for number range (slider) filters
 * Handles array values [min, max] for range filtering
 */
export const numberRangeFilter: AnyFilterFn = (
  row,
  columnId,
  filterValue,

  addMeta,
) => {
  if (!filterValue) return true

  // Handle ExtendedColumnFilter format
  // A rule is told by its operator; one without a value filters nothing.
  if (isFilterRule(filterValue)) {
    const filter = filterValue as ExtendedColumnFilter<RowData>
    if (!isValidFilter(filter)) return true
    return applyFilterOperator(
      row.getValue(columnId),
      filter.operator,
      filter.value,
    )
  }

  // Handle array format [min, max] from slider
  if (Array.isArray(filterValue) && filterValue.length === 2) {
    const [min, max] = filterValue
    // Float noise (0.1 + 0.2) must not push a value past a slider bound.
    const value = cleanNumber(Number(row.getValue(columnId)))
    if (isNaN(value)) return false
    const numMin = Number(min)
    const numMax = Number(max)
    if (isNaN(numMin) || isNaN(numMax)) return false
    return value >= numMin && value <= numMax
  }

  // Fallback to extendedFilter for other formats
  return extendedFilter(row, columnId, filterValue, addMeta)
}

/**
 * Filter function for date range filters
 * Handles both single date (timestamp) and date range [from, to] (timestamps)
 */
export const dateRangeFilter: AnyFilterFn = (
  row,
  columnId,
  filterValue,

  addMeta,
) => {
  if (!filterValue) return true

  // Handle ExtendedColumnFilter format
  // A rule is told by its operator; one without a value filters nothing.
  if (isFilterRule(filterValue)) {
    // A date column: compare whole days whatever the filter's variant says.
    const filter = filterValue as ExtendedColumnFilter<RowData>
    if (!isValidFilter(filter)) return true
    return applyFilter(filter, row.getValue(columnId), true)
  }

  // Compare whole days: the picker gives local midnight, cells carry a time.
  const rowDay = startOfDay(toTimestamp(row.getValue(columnId)))
  if (isNaN(rowDay)) return false

  // Handle array format [from, to] from date range picker (both ends kept)
  if (Array.isArray(filterValue)) {
    if (filterValue.length === 2) {
      const fromDay = startOfDay(toTimestamp(filterValue[0]))
      const toDay = startOfDay(toTimestamp(filterValue[1]))
      if (isNaN(fromDay) || isNaN(toDay)) return false
      return rowDay >= fromDay && rowDay <= toDay
    }
    // Single date in array
    if (filterValue.length === 1) {
      return rowDay === startOfDay(toTimestamp(filterValue[0]))
    }
  }

  // Handle single timestamp
  if (typeof filterValue === "number") {
    return rowDay === startOfDay(filterValue)
  }

  // Fallback to extendedFilter for other formats
  return extendedFilter(row, columnId, filterValue, addMeta)
}

/**
 * Helper function to create filter value with operator
 *
 * @param operator - The filter operator to apply
 * @param value - The value to filter by
 * @returns ExtendedColumnFilter object with default properties
 */
export const createFilterValue = <TData = RowData>(
  operator: FilterOperator,
  value: string | number | boolean | null | undefined | string[],
): ExtendedColumnFilter<TData> => {
  return {
    id: "" as Extract<keyof TData, string>, // Will be set by the column
    filterId: "", // Will be set by the filter system
    operator,
    value: value as string | string[],
    variant: FILTER_VARIANTS.TEXT, // Default variant
    joinOperator: JOIN_OPERATORS.AND, // Default join operator
  }
}
// Mixed AND/OR: filters tagged JOIN_OPERATORS.MIXED apply AND-before-OR
// precedence. Pure AND still goes through columnFilters for perf.

/**
 * The raw value a slider or date picker filter reads: `[min, max]`,
 * `[from, to]` or one timestamp. The filter menu and inline filter store the
 * same filter as an "is between" / "is" `ExtendedColumnFilter`, so unwrap
 * that; any other shape is returned as-is for the caller's own parser.
 */
export function rangeFilterValue(value: unknown): unknown {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return value
  }
  const { operator, value: inner } = value as Record<string, unknown>
  return operator === FILTER_OPERATORS.BETWEEN ||
    operator === FILTER_OPERATORS.EQ
    ? inner
    : value
}
