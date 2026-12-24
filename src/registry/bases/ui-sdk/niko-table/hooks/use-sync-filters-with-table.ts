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

/**
 * Filter-row state shared by the filter menu and the inline filter: read the
 * starting filters from table state, and write the rows back to the table.
 */

"use no memo"

import * as React from "react"
import type { ColumnFilter, RowData } from "@tanstack/react-table"

import {
  getSearchText,
  getValidFilters,
  normalizeFiltersFromUrl,
  processFiltersForLogic,
  withSearchText,
} from "../lib/data-table"
import { isDateChoice } from "../lib/filter-functions"
import {
  FILTER_OPERATORS,
  FILTER_VARIANTS,
  JOIN_OPERATORS,
} from "../lib/constants"
import type { DataTableInstance, ExtendedColumnFilter } from "../types"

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
  const globalFilter: unknown = table.state.globalFilter
  const fromColumns = normalizeFiltersFromUrl<TData>(
    (table.state.columnFilters ?? []).map(cf => columnFilterToRow(table, cf)),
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
  return (table.state.columnFilters ?? []).filter(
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
  const { globalFilter } = table.state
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
 * The table's filter state as text, to tell this hook's writes from others'.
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

/**
 * The filter rows to start with, read once on mount (URL restoration):
 * controlled filters if given, else the table's filters.
 */
export function useInitialFilters<TData extends RowData>(
  table: DataTableInstance<TData>,
  controlledFilters?: ExtendedColumnFilter<TData>[],
): ExtendedColumnFilter<TData>[] {
  return React.useMemo(() => {
    if (controlledFilters)
      return normalizeFiltersFromUrl<TData>(controlledFilters)
    return filtersFromTable(table)
    // Only on mount: later table state changes must not reset the rows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}

/**
 * Write the filter rows to the table whenever they change, and follow changes
 * others make (uncontrolled mode only; a controlled parent owns table state).
 *
 * - AND-only rows become `columnFilters`.
 * - OR / mixed rows, or two rows on one column, become one `globalFilter`
 *   object read by the custom global filter function.
 * - Rows still waiting for a value are left out, so adding a filter doesn't
 *   change the table until it has something to match.
 * - A search shares `globalFilter` with the OR rows, so every write keeps its
 *   text.
 * - When something else changes the table's filters (a column header filter,
 *   a faceted button, a clear button), `onExternalChange` gets the rows read
 *   back from the table plus any rows still waiting for a value, so the
 *   filter menu and inline filter always show what the table filters by.
 */
export function useSyncFiltersWithTable<TData extends RowData>(
  table: DataTableInstance<TData>,
  filters: ExtendedColumnFilter<TData>[],
  isControlled: boolean,
  onExternalChange?: (filters: ExtendedColumnFilter<TData>[]) => void,
) {
  const filterLogic = React.useMemo(
    () => processFiltersForLogic(filters),
    [filters],
  )

  // Custom filter logic reads the join operator from meta. A plain mutation
  // during render: it changes no state, so it triggers no re-render.
  if (table.options.meta) {
    table.options.meta.hasIndividualJoinOperators = true
    table.options.meta.joinOperator = filterLogic.joinOperator
  }

  // Read the latest table and rows inside effects without depending on them:
  // TanStack v9 hands out a new table object on every state change, so a
  // `table` dependency would re-run this write forever (two filters on one
  // column write a fresh globalFilter object each time).
  const tableRef = React.useRef(table)
  const filtersRef = React.useRef(filters)
  const onExternalChangeRef = React.useRef(onExternalChange)
  React.useLayoutEffect(() => {
    tableRef.current = table
    filtersRef.current = filters
    onExternalChangeRef.current = onExternalChange
  })

  const { columnFilters, globalFilter } = table.state
  const stateKey = filterStateKey(columnFilters, globalFilter)
  // The filter state this hook last wrote, and the last one it saw.
  const writtenKey = React.useRef(stateKey)
  const seenKey = React.useRef(stateKey)
  // Set by the write below, read by the effect after it in the same commit.
  const wroteThisCommit = React.useRef(false)

  React.useEffect(() => {
    if (isControlled) return
    wroteThisCommit.current = true
    const table = tableRef.current
    const next = toTableState(table, filterLogic)
    writtenKey.current = filterStateKey(next.columnFilters, next.rows)
    writeTableState(table, next)
  }, [filterLogic, isControlled])

  React.useEffect(() => {
    const wrote = wroteThisCommit.current
    if (isControlled || stateKey === seenKey.current) return
    seenKey.current = stateKey
    // The write above already replaces this state. Reading it back would
    // restore rows a Reset just cleared, and the two effects would then undo
    // each other forever.
    if (wrote || stateKey === writtenKey.current) return
    // Someone else changed the filters: show the table's, keep unfinished rows.
    writtenKey.current = stateKey
    const ready = new Set(
      getValidFilters(filtersRef.current).map(f => f.filterId),
    )
    onExternalChangeRef.current?.([
      ...filtersFromTable(tableRef.current),
      ...filtersRef.current.filter(f => !ready.has(f.filterId)),
    ])
  }, [stateKey, isControlled])

  // After both effects, every commit: the flag only covers its own commit.
  React.useEffect(() => {
    wroteThisCommit.current = false
  })
}
