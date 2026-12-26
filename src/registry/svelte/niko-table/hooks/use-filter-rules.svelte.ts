/**
 * The filter rules of the filter menu and the inline filter: read them from the
 * table, and write them back.
 */
import { untrack } from "svelte"
import type { ColumnFilter, RowData } from "@tanstack/svelte-table"
import type { DataTableInstance, ExtendedColumnFilter } from "../types.js"
import {
  FILTER_OPERATORS,
  FILTER_VARIANTS,
  JOIN_OPERATORS,
} from "../lib/constants.js"
import {
  getSearchText,
  getValidFilters,
  normalizeFiltersFromUrl,
  processFiltersForLogic,
  withSearchText,
} from "../lib/data-table.js"
import { isDateChoice } from "../lib/filter-functions.js"
import { uniqueKeys } from "../lib/unique.js"
import { useTableState } from "./use-table-state.svelte.js"

/** True when `value` is the `{ filters, joinOperator }` object these hooks write. */
function isFilterRowsGlobalFilter(
  value: unknown,
): value is { filters: unknown; joinOperator?: unknown } {
  return value !== null && typeof value === "object" && "filters" in value
}

const DATE_VARIANTS: readonly string[] = [
  FILTER_VARIANTS.DATE,
  FILTER_VARIANTS.DATE_RANGE,
]
const RANGE_VARIANTS: readonly string[] = [
  FILTER_VARIANTS.NUMBER,
  FILTER_VARIANTS.RANGE,
  ...DATE_VARIANTS,
]

/**
 * The `filterId` of a pick made outside the menu, such as in a column header:
 * the next pick on that column replaces it, and never a rule from the menu.
 * `TableFacetedFilter` stores its picks with it too.
 */
const pickId = (columnId: string) => `faceted-${columnId}`

/**
 * One `columnFilters` entry as a filter row. Filter menu, inline and faceted
 * filters store a row already; the slider and date picker store a bare
 * `[min, max]`, `[from, to]` or timestamp, which becomes an "is between" or
 * "is" row so their filter shows up here too. Anything else (a value with
 * more than two entries, a column with no range variant) has no row: it
 * returns `undefined` and the write below leaves it in the table.
 */
function columnFilterToRow<TData extends RowData>(
  table: DataTableInstance<TData>,
  { id, value }: ColumnFilter,
): unknown {
  const variant = table.getColumn(id)?.columnDef.meta?.variant
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    // A row stored without its variant (older writes, hand-built state):
    // take the column's, and a list of picks is a multi-select.
    if ("variant" in value && value.variant) return value
    const picks = Array.isArray((value as { value?: unknown }).value)
    return {
      ...value,
      variant:
        picks && variant === FILTER_VARIANTS.SELECT
          ? FILTER_VARIANTS.MULTI_SELECT
          : (variant ?? FILTER_VARIANTS.TEXT),
    }
  }
  if (!variant || !RANGE_VARIANTS.includes(variant)) return undefined
  const toText = (v: unknown) => (v == null ? "" : String(v))
  const values = Array.isArray(value) ? value : [value]
  if (values.length < 1 || values.length > 2) return undefined
  // No rule says "these dates or no date set".
  if (DATE_VARIANTS.includes(variant) && values.some(isDateChoice))
    return undefined
  const pick = { id, variant, filterId: pickId(id) }
  return values.length === 2
    ? {
        ...pick,
        operator: FILTER_OPERATORS.BETWEEN,
        value: values.map(toText),
      }
    : { ...pick, operator: FILTER_OPERATORS.EQ, value: toText(values[0]) }
}

/**
 * Add column filters to OR rows. The table applies them on top of the rows, so
 * each goes into every OR group: "A or B" and C is "A and C or B and C".
 */
function addToEveryGroup<TData extends RowData>(
  rows: ExtendedColumnFilter<TData>[],
  added: ExtendedColumnFilter<TData>[],
): ExtendedColumnFilter<TData>[] {
  if (added.length === 0 || rows.length === 0) return [...rows, ...added]
  const groups: ExtendedColumnFilter<TData>[][] = []
  rows.forEach((row, index) => {
    if (index === 0 || row.joinOperator === JOIN_OPERATORS.OR)
      groups.push([row])
    else groups.at(-1)!.push(row)
  })
  const keyOf = ({ id, operator, value }: ExtendedColumnFilter<TData>) =>
    JSON.stringify([id, operator, value])
  const addedIds = new Set<string>(added.map(filter => filter.id))
  // `startsWith`: rows split or repeated across groups get a longer id.
  const isEarlierPick = (row: ExtendedColumnFilter<TData>) =>
    addedIds.has(row.id) && row.filterId.startsWith(pickId(row.id))
  // An earlier pick that is still in every group: the new one takes its place.
  const replaced = new Set(
    groups[0]!
      .filter(isEarlierPick)
      .map(keyOf)
      .filter(key =>
        groups.every(group =>
          group.some(row => isEarlierPick(row) && keyOf(row) === key),
        ),
      ),
  )
  const picks = added.map(row => ({ ...row, filterId: pickId(row.id) }))
  const seen = new Set<string>()
  return groups.flatMap((group, groupIndex) =>
    [
      ...group.filter(row => !(isEarlierPick(row) && replaced.has(keyOf(row)))),
      ...picks,
    ].map((row, index) => {
      let { filterId } = row
      while (seen.has(filterId)) filterId += "~"
      seen.add(filterId)
      const joinOperator =
        index === 0 && groupIndex > 0 ? JOIN_OPERATORS.OR : JOIN_OPERATORS.AND
      return { ...row, filterId, joinOperator }
    }),
  )
}

/**
 * The filter rows the table holds now: its `columnFilters` (AND logic), inside
 * each group of its `globalFilter` object (OR logic) when it has one.
 */
export function filtersFromTable<TData extends RowData>(
  table: DataTableInstance<TData>,
): ExtendedColumnFilter<TData>[] {
  const globalFilter: unknown = table.atoms.globalFilter?.get()
  const fromColumns = normalizeFiltersFromUrl<TData>(
    (table.atoms.columnFilters?.get() ?? []).map(cf =>
      columnFilterToRow(table, cf),
    ),
  )
  if (!isFilterRowsGlobalFilter(globalFilter)) return fromColumns
  const rows = normalizeFiltersFromUrl<TData>(globalFilter.filters)
  return fromColumns.length > 0 ? addToEveryGroup(rows, fromColumns) : rows
}

/**
 * Column filters with no filter row (see `columnFilterToRow`), minus columns
 * the rows now filter themselves. Every write keeps them: a custom widget's
 * value must not vanish because a rule was added or removed in the menu.
 */
export function columnFiltersWithoutRow<TData extends RowData>(
  table: DataTableInstance<TData>,
  rowIds: ReadonlySet<string>,
): ColumnFilter[] {
  return (table.atoms.columnFilters?.get() ?? []).filter(
    cf => !rowIds.has(cf.id) && columnFilterToRow(table, cf) === undefined,
  )
}

/** Filter rows as the table state that holds them. */
function toTableState<TData extends RowData>(
  table: DataTableInstance<TData>,
  filterLogic: ReturnType<typeof processFiltersForLogic<TData>>,
) {
  const ready = getValidFilters(filterLogic.processedFilters)
  const kept = columnFiltersWithoutRow(
    table,
    new Set(ready.map(filter => filter.id)),
  )
  if (filterLogic.shouldUseGlobalFilter) {
    const rows = { filters: ready, joinOperator: filterLogic.joinOperator }
    return { columnFilters: kept, rows }
  }
  const written: ColumnFilter[] = ready.map(filter => ({
    id: filter.id,
    value: {
      operator: filter.operator,
      value: filter.value,
      variant: filter.variant,
      id: filter.id,
      filterId: filter.filterId,
      joinOperator: filter.joinOperator,
    },
  }))
  return { columnFilters: [...written, ...kept], rows: null }
}

function writeTableState<TData extends RowData>(
  table: DataTableInstance<TData>,
  { columnFilters, rows }: ReturnType<typeof toTableState<TData>>,
) {
  const globalFilter: unknown = table.atoms.globalFilter?.get()
  // The search text shares `globalFilter` with the rows, so keep it.
  const search = getSearchText(globalFilter)
  if (rows) {
    const next = withSearchText(rows, search)
    table.setColumnFilters(columnFilters)
    table.setGlobalFilter(next)
    return { columnFilters, globalFilter: next }
  }
  const hadRows = isFilterRowsGlobalFilter(globalFilter)
  if (hadRows) table.setGlobalFilter(search)
  table.setColumnFilters(columnFilters)
  return { columnFilters, globalFilter: hadRows ? search : globalFilter }
}

/**
 * Replace the table's filter rows once, from outside the filter menu. The
 * menu and inline filter follow, as they do any outside change. Returns the
 * state it wrote.
 */
export function setTableFilters<TData extends RowData>(
  table: DataTableInstance<TData>,
  filters: ExtendedColumnFilter<TData>[],
) {
  return writeTableState(
    table,
    toTableState(table, processFiltersForLogic(filters)),
  )
}

/**
 * The table's filter state as text, to tell `useFilterRules`'s writes from others'.
 * Without the search text: a search changes no rule.
 */
function filterStateKey(columnFilters: unknown, globalFilter: unknown) {
  return JSON.stringify({
    columnFilters: columnFilters ?? [],
    rows: isFilterRowsGlobalFilter(globalFilter)
      ? [globalFilter.filters, globalFilter.joinOperator]
      : null,
  })
}

/** With these, an array is a list of picks. Else it may be a range. */
const PICK_OPERATORS: readonly string[] = [
  FILTER_OPERATORS.IN,
  FILTER_OPERATORS.NOT_IN,
]

/** Rules as a menu can draw them: each under its own id, each pick once. */
function withoutRepeats<TData>(
  rules: ExtendedColumnFilter<TData>[],
): ExtendedColumnFilter<TData>[] {
  const ids = uniqueKeys(rules.map(rule => rule.filterId))
  return rules.map((rule, i) => ({
    ...rule,
    filterId: ids[i]!,
    value:
      PICK_OPERATORS.includes(rule.operator) && Array.isArray(rule.value)
        ? [...new Set(rule.value)]
        : rule.value,
  }))
}

/**
 * The rules a menu shows. Set `current` and the table is filtered too.
 *
 * - AND-only rules become `columnFilters`. OR and mixed rules, or two on one
 *   column, become one `globalFilter` object, which keeps the search text.
 * - A rule still waiting for a value does not reach the table.
 * - Filters set elsewhere (a header, a slider, a reset button) show up here,
 *   beside the rules still waiting.
 * - `bound` is the menu's `bind:filters`, kept equal both ways, and `assign`
 *   sets it.
 */
export function useFilterRules<TData extends RowData>(
  table: () => DataTableInstance<TData>,
  bound: () => ExtendedColumnFilter<TData>[] | undefined,
  assign: (filters: ExtendedColumnFilter<TData>[]) => void,
) {
  const stored = useTableState(
    () => {
      const filters = bound()
      return filters && normalizeFiltersFromUrl<TData>(filters)
    },
    assign,
    untrack(() => filtersFromTable(table())),
    () => {},
  )
  const rules = $derived(withoutRepeats(stored.current))
  const tableKey = $derived(
    filterStateKey(
      table().atoms.columnFilters?.get(),
      table().atoms.globalFilter?.get(),
    ),
  )
  const rulesKey = $derived(JSON.stringify(rules))
  /** The two as they were when they last agreed. */
  let seenTable = untrack(() => tableKey)
  let seenRules = untrack(() => rulesKey)

  function write() {
    const next = toTableState(table(), processFiltersForLogic(rules))
    seenTable = filterStateKey(next.columnFilters, next.rows)
    seenRules = rulesKey
    writeTableState(table(), next)
  }
  function follow() {
    seenTable = tableKey
    const ready = new Set(getValidFilters(rules).map(f => f.filterId))
    const next = withoutRepeats([
      ...filtersFromTable(table()),
      ...rules.filter(f => !ready.has(f.filterId)),
    ])
    stored.set(next)
    seenRules = rulesKey
    // The page kept rules of its own: they hold for the table too.
    if (seenRules !== JSON.stringify(next)) write()
  }

  if (untrack(bound)) untrack(write)
  $effect.pre(() => {
    // Both read each time, so that the effect runs again for either.
    const [isNewRules, isNewTable] = [
      rulesKey !== seenRules,
      tableKey !== seenTable,
    ]
    if (isNewRules) untrack(write)
    else if (isNewTable) untrack(follow)
  })

  return {
    get current() {
      return rules
    },
    set current(next) {
      stored.set(next)
      // At once, so the table never shows a frame of the old filters.
      untrack(write)
    },
  }
}
