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

import * as React from "react"
import type { ColumnFilter, RowData } from "@tanstack/react-table"

import {
  getValidFilters,
  normalizeFiltersFromUrl,
  processFiltersForLogic,
} from "../lib/data-table"
import { FILTER_OPERATORS, FILTER_VARIANTS } from "../lib/constants"
import type { DataTableInstance, ExtendedColumnFilter } from "../types"

/** True when `value` is the `{ filters, joinOperator }` object these hooks write. */
function isFilterRowsGlobalFilter(
  value: unknown,
): value is { filters: unknown } {
  return value !== null && typeof value === "object" && "filters" in value
}

const RANGE_VARIANTS: readonly string[] = [
  FILTER_VARIANTS.NUMBER,
  FILTER_VARIANTS.RANGE,
  FILTER_VARIANTS.DATE,
  FILTER_VARIANTS.DATE_RANGE,
]

/**
 * One `columnFilters` entry as a filter row. Filter menu, inline and faceted
 * filters store a row already; the slider and date picker store a bare
 * `[min, max]`, `[from, to]` or timestamp, which becomes an "is between" or
 * "is" row so their filter shows up here too. Anything else is dropped.
 */
function columnFilterToRow<TData extends RowData>(
  table: DataTableInstance<TData>,
  { id, value }: ColumnFilter,
): unknown {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    return value
  }
  const variant = table.getColumn(id)?.columnDef.meta?.variant
  if (!variant || !RANGE_VARIANTS.includes(variant)) return undefined
  const toText = (v: unknown) => (v == null ? "" : String(v))
  const values = Array.isArray(value) ? value : [value]
  return values.length === 2
    ? {
        id,
        variant,
        operator: FILTER_OPERATORS.BETWEEN,
        value: values.map(toText),
      }
    : { id, variant, operator: FILTER_OPERATORS.EQ, value: toText(values[0]) }
}

/**
 * The filter rows to start with, read once on mount (URL restoration):
 * controlled filters if given, else the table's `globalFilter` object (OR
 * logic), else its `columnFilters` (AND logic).
 */
export function useInitialFilters<TData extends RowData>(
  table: DataTableInstance<TData>,
  controlledFilters?: ExtendedColumnFilter<TData>[],
): ExtendedColumnFilter<TData>[] {
  return React.useMemo(() => {
    if (controlledFilters)
      return normalizeFiltersFromUrl<TData>(controlledFilters)

    const globalFilter: unknown = table.state.globalFilter
    if (isFilterRowsGlobalFilter(globalFilter)) {
      return normalizeFiltersFromUrl<TData>(globalFilter.filters)
    }

    const fromColumns = (table.state.columnFilters ?? []).map(cf =>
      columnFilterToRow(table, cf),
    )
    return normalizeFiltersFromUrl<TData>(fromColumns)
    // Only on mount: later table state changes must not reset the rows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}

/**
 * Write the filter rows to the table whenever they change (uncontrolled mode
 * only; a controlled parent owns table state).
 *
 * - AND-only rows become `columnFilters`.
 * - OR / mixed rows, or two rows on one column, become one `globalFilter`
 *   object read by the custom global filter function.
 * - Rows still waiting for a value are left out, so adding a filter doesn't
 *   change the table until it has something to match.
 * - The AND path clears `globalFilter` only when it holds this hook's own
 *   object, so a text search sharing `globalFilter` survives.
 */
export function useSyncFiltersWithTable<TData extends RowData>(
  table: DataTableInstance<TData>,
  filters: ExtendedColumnFilter<TData>[],
  isControlled: boolean,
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

  // Read the latest table inside the effect without depending on it:
  // TanStack v9 hands out a new table object on every state change, so a
  // `table` dependency would re-run this write forever (two filters on one
  // column write a fresh globalFilter object each time).
  const tableRef = React.useRef(table)
  React.useLayoutEffect(() => {
    tableRef.current = table
  })

  React.useEffect(() => {
    if (isControlled) return
    const table = tableRef.current
    const ready = getValidFilters(filterLogic.processedFilters)

    if (filterLogic.shouldUseGlobalFilter) {
      table.resetColumnFilters()
      table.setGlobalFilter({
        filters: ready,
        joinOperator: filterLogic.joinOperator,
      })
      return
    }

    if (isFilterRowsGlobalFilter(table.state.globalFilter)) {
      table.setGlobalFilter("")
    }
    table.setColumnFilters(
      ready.map(filter => ({
        id: filter.id,
        value: {
          operator: filter.operator,
          value: filter.value,
          id: filter.id,
          filterId: filter.filterId,
          joinOperator: filter.joinOperator,
        },
      })),
    )
  }, [filterLogic, isControlled])
}
