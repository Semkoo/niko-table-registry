"use client"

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
import {
  TableFacetedFilter,
  TableFacetedFilterContent,
  useTableFacetedFilter,
  type TableFacetedFilterProps,
} from "../filters/table-faceted-filter"
import { useDataTable } from "../core/data-table-context"
import type { DataTableInstance, Option } from "../types"
import { useDerivedColumnTitle } from "../hooks/use-derived-column-title"
import { useGeneratedOptionsForColumn } from "../hooks/use-generated-options"
import { buildFacetedOptions } from "../lib/build-faceted-options"

import type { RowData } from "@tanstack/react-table"
type DataTableFacetedFilterProps<TData extends RowData, TValue> = Omit<
  TableFacetedFilterProps<TData, TValue>,
  "column" | "options"
> & {
  /**
   * The accessor key of the column to filter (matches column definition)
   */
  accessorKey: keyof TData & string
  /**
   * Optional title override (if not provided, will use column.meta.label)
   */
  title?: string
  /**
   * Static options (if provided, will be used instead of dynamic generation)
   */
  options?: Option[]
  /**
   * Whether to show counts for each option
   * @default true
   */
  showCounts?: boolean
  /**
   * Whether to update counts based on other active filters
   * @default true
   */
  dynamicCounts?: boolean
  /**
   * If true, only show options that exist in the currently filtered table rows.
   * If false, show all options from the entire dataset (useful for multi-select filters
   * where you want to see all possible options even if they're not in the current filtered results).
   * @default !multiple (true for single-select, false for multi-select)
   */
  limitToFilteredRows?: boolean
}

/**
 * A faceted filter component that automatically connects to the DataTable context
 * and dynamically generates options with counts based on the filtered data.
 *
 * @example - Auto-detect options from data with dynamic counts
 * const columns: DataTableColumnDef[] = [{ accessorKey: "category", ..., meta: { label: "Category" } }, ...]
 * <DataTableFacetedFilter accessorKey="category" />
 *
 * @example - With static options
 * const categoryOptions: Option[] = [
 *   { label: "Electronics", value: "electronics" },
 *   { label: "Clothing", value: "clothing" },
 * ]
 * <DataTableFacetedFilter
 *   accessorKey="category"
 *   title="Category"
 *   options={categoryOptions}
 * />
 *
 * @example - With dynamic option generation and multiple selection
 * <DataTableFacetedFilter
 *   accessorKey="brand"
 *   title="Brand"
 *   multiple
 *   dynamicCounts
 * />
 *
 * @example - Without counts
 * <DataTableFacetedFilter
 *   accessorKey="status"
 *   showCounts={false}
 * />
 */

interface UseFacetedOptionsArgs<TData extends RowData> {
  table: DataTableInstance<TData>
  accessorKey: string
  options?: Option[]
  showCounts: boolean
  dynamicCounts: boolean
  limitToFilteredRows: boolean
  precomputedOptions?: Record<string, Option[]>
}

// Resolves option list in priority order: 1) caller `options`, 2) meta-aware
// generator (select/multiSelect), 3) data-derived fallback. Memo gates it so
// we don't walk rows twice.
function useFacetedOptions<TData extends RowData>({
  table,
  accessorKey,
  options,
  showCounts,
  dynamicCounts,
  limitToFilteredRows,
  precomputedOptions,
}: UseFacetedOptionsArgs<TData>): Option[] {
  const column = table.getColumn(accessorKey)

  // The meta-aware generator is authoritative for declared select variants —
  // it handles augment/preserve strategies and per-column meta overrides.
  // It returns `[]` for columns that don't match a select variant, which is
  // how we detect "fall back to data-derived options."
  const metaGenerated = precomputedOptions?.[accessorKey] ?? []
  const needsFallbackGeneration = !precomputedOptions
  const perColumnGenerated = useGeneratedOptionsForColumn(
    table,
    needsFallbackGeneration ? accessorKey : "__noop__",
    {
      showCounts,
      dynamicCounts,
      limitToFilteredRows,
    },
  )
  const resolvedMetaGenerated = needsFallbackGeneration
    ? perColumnGenerated
    : metaGenerated

  // Pull state slices for memo reactivity.
  const state = table.state
  // Deferred like the rows below: a search keystroke or filter pick paints the
  // filtered table first; each facet re-walks every row (seconds at 500k).
  const columnFilters = React.useDeferredValue(state.columnFilters)
  const globalFilter = React.useDeferredValue(state.globalFilter)

  // Extract `coreRows` so async-data row-array identity drives recompute;
  // `table` ref is stable and would hold stale (empty) results. Deferred so a
  // data edit paints before the counts are recounted (see useGeneratedOptions).
  const coreRows = React.useDeferredValue(table.getCoreRowModel().rows)
  // Key the memo on what it reads, never on `table`: `table` changes identity
  // on every state change (row selection, sizing, pinning), and keying on it
  // re-walked every row each time.
  const columnDefs = table.options.columns
  const globalFilterFn = table.options.globalFilterFn

  return React.useMemo((): Option[] => {
    if (!column) return []

    const meta = column.columnDef.meta
    const autoOptionsFormat = meta?.autoOptionsFormat ?? true
    const formatOptionLabel = meta?.formatOptionLabel

    // Priority 1: caller-supplied options — always wins over meta/data.
    if (options && options.length > 0) {
      return buildFacetedOptions(
        table,
        coreRows,
        accessorKey,
        columnFilters,
        globalFilter,
        {
          staticOptions: options,
          limitToFilteredRows,
          dynamicCounts,
          showCounts,
          autoOptionsFormat,
          formatOptionLabel,
        },
      )
    }

    // Priority 2: trust the meta-aware generator when it produced anything.
    // (Preserved original "non-empty result wins" behavior so auto-generated
    // columns with valid data don't get clobbered by the fallback.)
    if (resolvedMetaGenerated.length > 0) return resolvedMetaGenerated

    // Priority 3: data-derived fallback for non-select variants (or select
    // variants that had no rows to work with — empty output either way).
    return buildFacetedOptions(
      table,
      coreRows,
      accessorKey,
      columnFilters,
      globalFilter,
      {
        limitToFilteredRows,
        dynamicCounts,
        showCounts,
        autoOptionsFormat,
        formatOptionLabel,
      },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `table` on purpose: see columnDefs
  }, [
    column,
    options,
    resolvedMetaGenerated,
    columnDefs,
    globalFilterFn,
    coreRows,
    accessorKey,
    columnFilters,
    globalFilter,
    limitToFilteredRows,
    dynamicCounts,
    showCounts,
  ])
}

/**
 * Shared setup for the two exported wrapper components. Keeps column lookup,
 * title derivation, and options resolution in one place so the wrappers stay
 * thin.
 */
function useFacetedFilterSetup<TData extends RowData>({
  accessorKey,
  options,
  showCounts,
  dynamicCounts,
  limitToFilteredRows,
  title,
}: {
  accessorKey: string
  options?: Option[]
  showCounts: boolean
  dynamicCounts: boolean
  limitToFilteredRows: boolean
  title?: string
}) {
  const { table, generatedOptionsMap } = useDataTable<TData>()
  const column = table.getColumn(accessorKey)

  const derivedTitle = useDerivedColumnTitle(column, accessorKey, title)

  const dynamicOptions = useFacetedOptions({
    table,
    accessorKey,
    options,
    showCounts,
    dynamicCounts,
    limitToFilteredRows,
    precomputedOptions: generatedOptionsMap,
  })

  return { table, column, derivedTitle, dynamicOptions }
}

export function DataTableFacetedFilter<
  TData extends RowData,
  TValue = unknown,
>({
  accessorKey,
  options,
  showCounts = true,
  dynamicCounts = true,
  limitToFilteredRows,
  title,
  multiple,
  trigger,
  ...props
}: DataTableFacetedFilterProps<TData, TValue>) {
  // Default: multi-select shows all options, single-select filters to visible rows
  const resolvedLimitToFilteredRows = limitToFilteredRows ?? !multiple

  const { column, derivedTitle, dynamicOptions } = useFacetedFilterSetup<TData>(
    {
      accessorKey: accessorKey as string,
      options,
      showCounts,
      dynamicCounts,
      limitToFilteredRows: resolvedLimitToFilteredRows,
      title,
    },
  )

  // Early return if column not found
  if (!column) {
    console.warn(
      `Column with accessorKey "${accessorKey}" not found in table columns`,
    )
    return null
  }

  return (
    <TableFacetedFilter
      column={column}
      options={dynamicOptions}
      title={derivedTitle}
      multiple={multiple}
      trigger={trigger}
      {...props}
    />
  )
}

/**
 * @required displayName is required for auto feature detection
 * @see "feature-detection.ts"
 */

DataTableFacetedFilter.displayName = "DataTableFacetedFilter"

export function DataTableFacetedFilterContent<
  TData extends RowData,
  TValue = unknown,
>({
  accessorKey,
  options,
  showCounts = true,
  dynamicCounts = true,
  limitToFilteredRows,
  title,
  multiple,
  onValueChange,
}: DataTableFacetedFilterProps<TData, TValue>) {
  // Default: multi-select shows all options, single-select filters to visible rows
  const resolvedLimitToFilteredRows = limitToFilteredRows ?? !multiple

  const { column, derivedTitle, dynamicOptions } = useFacetedFilterSetup<TData>(
    {
      accessorKey: accessorKey as string,
      options,
      showCounts,
      dynamicCounts,
      limitToFilteredRows: resolvedLimitToFilteredRows,
      title,
    },
  )

  // Use the shared hook for filter logic
  const { selectedValues, hasFilter, onItemSelect, onReset } =
    useTableFacetedFilter({
      column,
      onValueChange,
      multiple,
    })

  if (!column) return null

  return (
    <TableFacetedFilterContent
      title={derivedTitle}
      options={dynamicOptions}
      selectedValues={selectedValues}
      hasFilter={hasFilter}
      onItemSelect={onItemSelect}
      onReset={onReset}
      multiple={multiple}
    />
  )
}

DataTableFacetedFilterContent.displayName = "DataTableFacetedFilterContent"
