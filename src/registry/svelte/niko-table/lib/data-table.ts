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

import { dataTableConfig } from "../config/data-table.js"
import {
  FILTER_OPERATORS,
  FILTER_VARIANTS,
  JOIN_OPERATORS,
} from "./constants.js"
import type {
  ExtendedColumnFilter,
  FilterOperator,
  FilterVariant,
  GlobalFilter,
} from "../types.js"

export function getFilterOperators(filterVariant: FilterVariant) {
  const operatorMap: Record<
    FilterVariant,
    { label: string; value: FilterOperator }[]
  > = {
    [FILTER_VARIANTS.TEXT]: dataTableConfig.textOperators,
    [FILTER_VARIANTS.NUMBER]: dataTableConfig.numericOperators,
    [FILTER_VARIANTS.RANGE]: dataTableConfig.numericOperators,
    [FILTER_VARIANTS.DATE]: dataTableConfig.dateOperators,
    [FILTER_VARIANTS.DATE_RANGE]: dataTableConfig.dateOperators,
    [FILTER_VARIANTS.BOOLEAN]: dataTableConfig.booleanOperators,
    [FILTER_VARIANTS.SELECT]: dataTableConfig.selectOperators,
    [FILTER_VARIANTS.MULTI_SELECT]: dataTableConfig.multiSelectOperators,
  }

  return operatorMap[filterVariant] ?? dataTableConfig.textOperators
}

export function getDefaultFilterOperator(filterVariant: FilterVariant) {
  const operators = getFilterOperators(filterVariant)

  return (
    operators[0]?.value ??
    (filterVariant === FILTER_VARIANTS.TEXT
      ? FILTER_OPERATORS.ILIKE
      : FILTER_OPERATORS.EQ)
  )
}

export function getCompatibleFilterValueForOperator(
  operator: FilterOperator,
  value: string | string[],
): string | string[] {
  if (
    operator === FILTER_OPERATORS.EMPTY ||
    operator === FILTER_OPERATORS.NOT_EMPTY
  ) {
    return ""
  }

  if (operator === FILTER_OPERATORS.BETWEEN) {
    return Array.isArray(value) ? value : ""
  }

  // A list operator keeps a typed value as a one-item list ("is" Alice →
  // "is any of" [Alice]).
  if (
    operator === FILTER_OPERATORS.IN ||
    operator === FILTER_OPERATORS.NOT_IN
  ) {
    if (Array.isArray(value)) return value
    return value === "" ? "" : [value]
  }

  // A one-item list becomes that value; a longer one has no single value.
  if (Array.isArray(value)) return value.length === 1 ? value[0]! : ""
  return value
}

/**
 * True when a filter row has something to match: `empty` / `not empty`, or a
 * value (a list needs every entry). Rows without one are ignored everywhere:
 * routing, merging and the filter functions.
 */
export function isValidFilter<TData>(
  filter: ExtendedColumnFilter<TData>,
): boolean {
  // isEmpty and isNotEmpty don't need values
  if (
    filter.operator === FILTER_OPERATORS.EMPTY ||
    filter.operator === FILTER_OPERATORS.NOT_EMPTY
  ) {
    return true
  }

  // For array values (like isBetween with range [min, max])
  if (Array.isArray(filter.value)) {
    // All array elements must be non-empty
    return (
      filter.value.length > 0 &&
      filter.value.every(val => val !== "" && val !== null && val !== undefined)
    )
  }

  // For non-array values
  return (
    filter.value !== "" && filter.value !== null && filter.value !== undefined
  )
}

export function getValidFilters<TData>(
  filters: ExtendedColumnFilter<TData>[],
): ExtendedColumnFilter<TData>[] {
  return filters.filter(isValidFilter)
}

/**
 * Operators whose same-column repetitions are equivalent to a single `IN`
 * (e.g. "brand is apple OR brand is samsung" ≡ "brand IN (apple, samsung)").
 */
const EQUALITY_OPERATORS = new Set<FilterOperator>([
  FILTER_OPERATORS.EQ,
  FILTER_OPERATORS.IN,
])

/**
 * Variants whose "is" rows become a multi-select `IN`. Dates compare whole
 * days, and an `IN` on a date column would lose that.
 */
const MERGEABLE_VARIANTS = new Set<FilterVariant>([
  FILTER_VARIANTS.SELECT,
  FILTER_VARIANTS.MULTI_SELECT,
])

/**
 * True when `filter` is an AND group on its own, and stays one whichever of
 * the rules without a value get one: it starts a group (first row, or joined
 * by OR) and every row after it, up to and including the next row with a
 * value, joins by OR.
 */
function isAlone<TData>(
  filters: ExtendedColumnFilter<TData>[],
  filter: ExtendedColumnFilter<TData>,
): boolean {
  const index = filters.indexOf(filter)
  if (index > 0 && filter.joinOperator !== JOIN_OPERATORS.OR) return false
  for (const next of filters.slice(index + 1)) {
    if (next.joinOperator !== JOIN_OPERATORS.OR) return false
    if (isValidFilter(next)) return true
  }
  return true
}

/**
 * Merge "is" / "is any of" rows on one column into a single `IN` entry, only
 * where that cannot change which rows match.
 *
 * @description Rows read like SQL: AND binds tighter than OR. A run of
 * same-column equality rows merges only when each row is its own AND group
 * (ORed on both sides), so "brand is A OR brand is B" becomes one `IN`: the
 * single `columnFilters` entry the faceted dropdown reads. Never across an
 * AND: "A OR B AND category is C" means "A OR (B AND C)", and never when a
 * rule with no value yet is ANDed to one of them. Only select columns merge
 * (see `MERGEABLE_VARIANTS`). Rows with no value are kept in place.
 */
function mergeOrJoinedEqualityFilters<TData>(
  filters: ExtendedColumnFilter<TData>[],
): ExtendedColumnFilter<TData>[] {
  type Filter = ExtendedColumnFilter<TData>
  const active = getValidFilters(filters)
  const mergeable = (index: number) =>
    EQUALITY_OPERATORS.has(active[index]!.operator) &&
    MERGEABLE_VARIANTS.has(active[index]!.variant) &&
    isAlone(filters, active[index]!)

  // Later members of a run point at its first member, which collects values.
  const headOf = new Map<Filter, Filter>()
  const valuesOf = new Map<Filter, string[]>()
  active.forEach((filter, index) => {
    if (!mergeable(index)) return
    const previous = active[index - 1]
    const head =
      previous && previous.id === filter.id && mergeable(index - 1)
        ? (headOf.get(previous) ?? previous)
        : filter
    if (head !== filter) headOf.set(filter, head)
    const values = valuesOf.get(head) ?? []
    const own = Array.isArray(filter.value) ? filter.value : [filter.value]
    for (const value of own) if (!values.includes(value)) values.push(value)
    valuesOf.set(head, values)
  })
  if (headOf.size === 0) return filters

  const heads = new Set(headOf.values())
  return filters.flatMap((filter): Filter[] => {
    if (headOf.has(filter)) return []
    if (!heads.has(filter)) return [filter]
    return [
      {
        ...filter,
        value: valuesOf.get(filter)!,
        variant: FILTER_VARIANTS.MULTI_SELECT,
        operator: FILTER_OPERATORS.IN,
      },
    ]
  })
}

/**
 * For menu display: show a multi-value `IN` row as one "is" row per value,
 * ORed, where that reads the same. Only an `IN` that is its own AND group
 * (`isAlone`) is split; next to an AND it stays one "is any of" row, since
 * "A OR B AND C" means "A OR (B AND C)". Row `filterId`s derive from the
 * parent row's id, column and value (`<parent>~in~brand~samsung`), so rows
 * don't remount across edits. Returns the input array unchanged (same
 * reference) when nothing is split.
 */
const EXPANDED_FILTER_ID_SEPARATOR = "~in~"

export function expandMergedEqualityFilters<TData>(
  filters: ExtendedColumnFilter<TData>[],
): ExtendedColumnFilter<TData>[] {
  const isExpandable = (filter: ExtendedColumnFilter<TData>) =>
    filter.operator === FILTER_OPERATORS.IN &&
    Array.isArray(filter.value) &&
    isValidFilter(filter) &&
    isAlone(filters, filter)

  if (!filters.some(isExpandable)) return filters

  return filters.flatMap(filter => {
    if (!isExpandable(filter) || !Array.isArray(filter.value)) return [filter]
    // Keyed by the parent row and the column, so two "is any of" rows that
    // share a value get different ids, even when one row's column was changed
    // and it kept its parent's id. A parent that was itself expanded and merged back keeps
    // its base id, so the rows stay the same across edits.
    const parentId = filter.filterId.split(EXPANDED_FILTER_ID_SEPARATOR)[0]
    return filter.value.map((value, valueIndex) => ({
      ...filter,
      value,
      variant: FILTER_VARIANTS.SELECT,
      operator: FILTER_OPERATORS.EQ,
      filterId: `${parentId}${EXPANDED_FILTER_ID_SEPARATOR}${filter.id}~${value}`,
      joinOperator:
        valueIndex === 0
          ? (filter.joinOperator ?? JOIN_OPERATORS.AND)
          : JOIN_OPERATORS.OR,
    }))
  })
}

/**
 * Decide where filter rows go. Rows read like SQL: AND binds tighter than
 * OR, the first row's join is ignored, and rows with no value are ignored.
 * Join operators are never rewritten, so "brand is Nike AND brand is Adidas"
 * matches nothing.
 *
 * Same-column "is" rows merge into one `IN` where that cannot change the
 * result (see {@link mergeOrJoinedEqualityFilters}). The rows then go to
 * `globalFilter` (mixed, AND before OR) when they have an OR or still have
 * two rows on one column (`columnFilters` holds one value per column), else
 * to `columnFilters` (AND).
 *
 * @param filters - Array of filters to process
 * @returns Object with `processedFilters`, `hasOrFilters`,
 *   `hasSameColumnFilters`, `shouldUseGlobalFilter`, and effective `joinOperator`.
 *
 * @example
 * ```ts
 * const result = processFiltersForLogic(filters)
 * if (result.shouldUseGlobalFilter) {
 *   setGlobalFilter({ filters: result.processedFilters, joinOperator: result.joinOperator })
 * } else {
 *   setColumnFilters(result.processedFilters.map(f => ({ id: f.id, value: f })))
 * }
 * ```
 */
export function processFiltersForLogic<TData>(
  inputFilters: ExtendedColumnFilter<TData>[],
): {
  processedFilters: ExtendedColumnFilter<TData>[]
  hasOrFilters: boolean
  hasSameColumnFilters: boolean
  shouldUseGlobalFilter: boolean
  joinOperator: typeof JOIN_OPERATORS.MIXED | typeof JOIN_OPERATORS.AND
} {
  const processedFilters = mergeOrJoinedEqualityFilters(inputFilters)
  const activeFilters = getValidFilters(processedFilters)

  const hasOrFilters = activeFilters.some(
    (filter, index) => index > 0 && filter.joinOperator === JOIN_OPERATORS.OR,
  )
  const columnIds = activeFilters.map(f => f.id)
  const hasSameColumnFilters = columnIds.length !== new Set(columnIds).size

  const shouldUseGlobalFilter = hasOrFilters || hasSameColumnFilters
  const joinOperator = shouldUseGlobalFilter
    ? JOIN_OPERATORS.MIXED
    : JOIN_OPERATORS.AND

  return {
    processedFilters,
    hasOrFilters,
    hasSameColumnFilters,
    shouldUseGlobalFilter,
    joinOperator,
  }
}

/* ------------------------------- Global filter ------------------------------ */

/** The search text in a `globalFilter`: all of it, or the part next to OR rules. */
export function getSearchText(globalFilter: unknown): string {
  const text =
    globalFilter !== null && typeof globalFilter === "object"
      ? (globalFilter as { search?: unknown }).search
      : globalFilter
  return text == null ? "" : String(text)
}

/**
 * A `globalFilter` with this search text: next to its OR rules when it has
 * them, else the text alone. TanStack has one `globalFilter`, and a search
 * must not remove the rules, nor the rules the search.
 *
 * @example
 * ```ts
 * // A new search keeps the rules.
 * table.setGlobalFilter(withSearchText(globalFilter, "sony"))
 * // New rules keep the search.
 * setGlobalFilter(prev => withSearchText(rules, getSearchText(prev)))
 * // No OR rules any more: only the search stays.
 * setGlobalFilter(getSearchText)
 * ```
 */
export function withSearchText(
  globalFilter: unknown,
  text: string,
): GlobalFilter {
  if (
    globalFilter === null ||
    typeof globalFilter !== "object" ||
    !("filters" in globalFilter)
  )
    return text
  const rules: Record<string, unknown> = { ...globalFilter }
  delete rules.search
  return text ? { ...rules, search: text } : rules
}

/* ----------------------------- URL filter state ----------------------------- */

/** A filter as stored in a URL: `filterId` is optional (regenerated on load). */
export type FilterWithoutId<TData> = Omit<
  ExtendedColumnFilter<TData>,
  "filterId"
>

/**
 * Create a deterministic filter ID based on filter properties, so filters
 * shared via URL get consistent IDs.
 */
export function createFilterId<TData>(
  filter: FilterWithoutId<TData>,
  index?: number,
): string {
  const valueStr =
    typeof filter.value === "string"
      ? filter.value
      : JSON.stringify(filter.value)
  // Include index as a fallback to ensure uniqueness for URL sharing
  const indexSuffix = typeof index === "number" ? `-${index}` : ""
  return `${filter.id}-${filter.operator}-${filter.variant}-${valueStr}${indexSuffix}`
}

/** True for an object with the string `id` and `operator` every filter needs. */
function isFilterLike<TData>(value: unknown): value is FilterWithoutId<TData> {
  if (value === null || typeof value !== "object") return false
  const { id, operator } = value as Record<string, unknown>
  return typeof id === "string" && typeof operator === "string"
}

/**
 * Normalize filters loaded from a URL (or any untrusted source): drop entries
 * that aren't filter objects and generate a `filterId` where it's missing.
 * Anything other than an array yields `[]`, so a hand-edited URL can't crash
 * the page. Returns the input array as-is when every entry is already valid.
 */
export function normalizeFiltersFromUrl<TData>(
  filters: unknown,
): ExtendedColumnFilter<TData>[] {
  if (!Array.isArray(filters)) return []
  const valid = filters.filter(isFilterLike<TData>)
  const hasAllIds = valid.every(
    (f): f is ExtendedColumnFilter<TData> => "filterId" in f && !!f.filterId,
  )
  // Keep the caller's array reference when nothing needs changing.
  if (hasAllIds && valid.length === filters.length) {
    return filters as ExtendedColumnFilter<TData>[]
  }
  return valid.map((filter, index) =>
    "filterId" in filter && filter.filterId
      ? (filter as ExtendedColumnFilter<TData>)
      : { ...filter, filterId: createFilterId(filter, index) },
  )
}

/**
 * Serialize filters for a URL without `filterId` (shorter URLs);
 * `normalizeFiltersFromUrl` regenerates it on load.
 */
export function serializeFiltersForUrl<TData>(
  filters: ExtendedColumnFilter<TData>[],
): FilterWithoutId<TData>[] {
  return filters.map(filter => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { filterId, ...filterWithoutId } = filter
    return filterWithoutId
  })
}
