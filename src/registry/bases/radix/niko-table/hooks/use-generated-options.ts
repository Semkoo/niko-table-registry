"use client"
"use no memo"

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
import * as React from "react"

import type { DataTableInstance, Option } from "../types"
import { formatLabel } from "../lib/format"
import { FILTER_VARIANTS } from "../lib/constants"
import {
  countRowValues,
  getFilteredRowsExcludingColumn,
} from "../lib/filter-rows"

import type { RowData } from "@tanstack/react-table"
export interface GenerateOptionsConfig {
  /**
   * Whether to include counts for each option label
   * @default true
   */
  showCounts?: boolean
  /**
   * If true, recompute counts based on the filtered rows; otherwise use all core rows
   * @default true
   */
  dynamicCounts?: boolean
  /**
   * If true, only generate options from filtered rows. If false, generate from all rows.
   * This controls which rows are used to generate the option list itself.
   * Note: This is separate from dynamicCounts which controls count calculation.
   * @default true
   */
  limitToFilteredRows?: boolean
  /**
   * Only generate options for these column ids (if provided)
   */
  includeColumns?: string[]
  /**
   * Exclude these column ids from option generation
   */
  excludeColumns?: string[]
  /**
   * Optional cap on number of options per column (after sorting)
   */
  limitPerColumn?: number
  /**
   * Default merge strategy when a column does not provide meta.mergeStrategy.
   * Column-level mergeStrategy still takes precedence.
   */
  mergeStrategy?: "preserve" | "augment" | "replace"
}

// Faceted options are built in three places (#314): buildFacetedOptions
// (toolbar filter), useGeneratedOptions (select/multiSelect options for many
// columns: filter menu, inline filter, header filter) and the column-header
// filter's fallback (other column types). They stay separate for now because
// their counting differs on purpose: the header filter counts WITH its own
// filter, hides caller options with count 0 (server-side narrowing) and honours
// mergeStrategy "augment"; the toolbar does none of these.
// The cost: every customization (a column meta setting) must be wired into all
// three, or one filter silently ignores it. formatOptionLabel was missed in the
// header fallback until #314. When you add or change a setting, change all three
// and test each. Goal: one shared builder with these differences as settings;
// pin each filter's current output with tests first, then swap it in.
/**
 * Generate a map of options for select/multiSelect columns based on table data.
 * Uses either filtered rows (dynamicCounts) or all core rows.
 */
export function useGeneratedOptions<TData extends RowData>(
  table: DataTableInstance<TData>,
  config: GenerateOptionsConfig = {},
): Record<string, Option[]> {
  const {
    showCounts = true,
    dynamicCounts = true,
    limitToFilteredRows = true,
    includeColumns,
    excludeColumns,
    limitPerColumn,
    mergeStrategy,
  } = config

  // Pull state slices to use as memo deps (stable values)
  const state = table.state
  // Deferred like the rows below: a search keystroke or filter pick paints the
  // filtered table first; each facet re-walks every row (seconds at 500k).
  const columnFilters = React.useDeferredValue(state.columnFilters)
  const globalFilter = React.useDeferredValue(state.globalFilter)

  // Deps are what option generation READS, never `table` itself: `useTable`
  // returns a new `table` on every state change (row selection, sizing,
  // pinning, sorting), and keying on it re-walked every row each time
  // (~400ms at 500k rows). Columns (incl. `meta.options`, filter fns) come from
  // `options.columns`; the global filter fn from `options.globalFilterFn`.
  const columnDefs = table.options.columns
  const globalFilterFn = table.options.globalFilterFn
  // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
  const columns = React.useMemo(() => table.getAllLeafColumns(), [columnDefs])

  // Extract `coreRows` so async-data row-array identity changes drive recompute;
  // the `table` ref is stable and would otherwise hold stale (empty) results.
  // Deferred: a data edit (a grid cell save or fill) paints first and the
  // counts follow in a background render, instead of the edit waiting on a
  // walk over every row (~300ms at 500k rows). Filter changes stay urgent.
  const coreRows = React.useDeferredValue(table.getCoreRowModel().rows)

  // Normalize array deps to stable strings for React hook linting
  const includeKey = includeColumns?.join(",") ?? ""
  const excludeKey = excludeColumns?.join(",") ?? ""

  // Expensive: walks all rows for each select column.
  // Memoize so generation only runs when columns, filters, or config change.
  const optionsByColumn = React.useMemo(() => {
    const result: Record<string, Option[]> = {}

    // Note: row selection is done per-column based on overrides

    for (const column of columns) {
      const meta = column.columnDef.meta ?? {}
      const variant = meta.variant ?? FILTER_VARIANTS.TEXT

      // Only generate for select-like variants
      if (
        variant !== FILTER_VARIANTS.SELECT &&
        variant !== FILTER_VARIANTS.MULTI_SELECT
      )
        continue

      const colId = column.id

      if (includeColumns && !includeColumns.includes(colId)) continue
      if (excludeColumns && excludeColumns.includes(colId)) continue

      // Respect per-column overrides
      const colAutoOptions = meta.autoOptions ?? true
      const colShowCounts = meta.showCounts ?? showCounts
      const colDynamicCounts = meta.dynamicCounts ?? dynamicCounts
      const colMerge = meta.mergeStrategy ?? mergeStrategy
      const colAutoOptionsFormat = meta.autoOptionsFormat ?? true
      const colFormatOptionLabel = meta.formatOptionLabel

      if (!colAutoOptions) {
        result[column.id] = meta.options ?? []
        continue
      }

      // `limitToFilteredRows` selects rows for option discovery; `dynamicCounts`
      // selects rows for count computation. Both exclude this column's own
      // filter. When both are true, compute once and reuse — was a double walk.
      // Hidden counts are not computed: each count walks every source row.
      const filteredRowsExcl =
        limitToFilteredRows || (colShowCounts && colDynamicCounts)
          ? getFilteredRowsExcludingColumn(
              table,
              coreRows,
              colId,
              columnFilters,
              globalFilter,
            )
          : coreRows
      const optionSourceRows = limitToFilteredRows ? filteredRowsExcl : coreRows
      const countSourceRows = colDynamicCounts ? filteredRowsExcl : coreRows
      const available = countRowValues(optionSourceRows, colId)
      const counts =
        !colShowCounts || optionSourceRows === countSourceRows
          ? available
          : countRowValues(countSourceRows, colId)

      // If we have static options with augment strategy, we use static options and only calculate counts
      if (meta.options && meta.options.length > 0 && colMerge === "augment") {
        // With limitToFilteredRows, only the static options that occur in
        // optionSourceRows.
        const filteredStaticOptions = limitToFilteredRows
          ? meta.options.filter((opt: Option) => available.has(opt.value))
          : meta.options

        // Fresh counts always win over caller-supplied counts.
        // Server-side tables that need true dataset-wide counts should pass
        // them through the faceted column-header `options` prop instead,
        // where caller-supplied counts are honored without mutation.
        result[colId] = filteredStaticOptions.map((opt: Option) => ({
          ...opt,
          // A blank value is not an option worth a count.
          count: colShowCounts
            ? opt.value.trim() === ""
              ? 0
              : (counts.get(opt.value) ?? 0)
            : undefined,
        }))
        continue
      }

      // For auto-generated options, discover from optionSourceRows
      const optionValues = Array.from(available.keys()).filter(
        value => value.trim() !== "",
      )

      // If we couldn't derive anything, skip (caller may still have static options)
      if (optionValues.length === 0) {
        result[colId] = []
        continue
      }

      const options: Option[] = optionValues
        .map(value => ({
          value,
          label: colFormatOptionLabel
            ? colFormatOptionLabel(value)
            : colAutoOptionsFormat
              ? formatLabel(value)
              : value,
          count: colShowCounts ? (counts.get(value) ?? 0) : undefined,
        }))
        .sort((a, b) => a.label.localeCompare(b.label))

      const finalOptions =
        typeof limitPerColumn === "number" && limitPerColumn > 0
          ? options.slice(0, limitPerColumn)
          : options

      // If static options exist and strategy is preserve, keep them untouched.
      // Per docs, `preserve` returns user-defined options as-is; counts are only
      // injected by `augment`. We still respect limitToFilteredRows to hide
      // options whose value is not present in the current option-source rows.
      if (
        meta.options &&
        meta.options.length > 0 &&
        (!colMerge || colMerge === "preserve")
      ) {
        result[colId] = limitToFilteredRows
          ? meta.options.filter((opt: Option) => available.has(opt.value))
          : meta.options
        continue
      }

      // Else, replace with generated
      result[colId] = finalOptions
    }

    return result
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    columns,
    coreRows,
    globalFilterFn,
    dynamicCounts,
    showCounts,
    includeKey,
    excludeKey,
    limitPerColumn,
    mergeStrategy,
    limitToFilteredRows,
    // Recompute when filters/global filter change to keep counts in sync
    columnFilters,
    globalFilter,
  ])

  return optionsByColumn
}

/**
 * Convenience: generate options only for a specific column id
 */
export function useGeneratedOptionsForColumn<TData extends RowData>(
  table: DataTableInstance<TData>,
  columnId: string,
  config?: GenerateOptionsConfig,
): Option[] {
  const map = useGeneratedOptions(table, {
    ...config,
    includeColumns: [columnId],
  })
  return map[columnId] ?? []
}
