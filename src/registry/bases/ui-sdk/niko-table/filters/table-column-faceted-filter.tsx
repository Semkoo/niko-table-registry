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
import React from "react"
import type { RowData } from "@tanstack/react-table"
import { CircleHelp, Filter, FilterX } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenuSeparator,
  DropdownMenuGroup,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { TABLE_TOOLTIP_DELAY_MS } from "../lib/constants"
import {
  TableFacetedFilter,
  TableFacetedFilterContent,
  useTableFacetedFilter,
} from "./table-faceted-filter"
import { useDerivedColumnTitle } from "../hooks/use-derived-column-title"
import { useGeneratedOptionsForColumn } from "../hooks/use-generated-options"
import { extractFilterSelectedValues } from "../lib/build-faceted-options"
import { formatLabel } from "../lib/format"
import type { DataTableColumn, DataTableInstance, Option } from "../types"

/**
 * A standard filter trigger button (Funnel icon).
 */
export function TableColumnFilterTrigger<TData extends RowData, TValue>({
  column,
  className,
  ...props
}: {
  column: DataTableColumn<TData, TValue>
} & React.ComponentProps<typeof Button>) {
  const isFiltered = column.getIsFiltered()

  const Icon = isFiltered ? FilterX : Filter

  return (
    <Button
      variant="ghost"
      size="icon"
      className={cn(
        "size-7 transition-opacity dark:text-muted-foreground",
        isFiltered && "text-primary",
        className,
      )}
      {...props}
    >
      <Icon className="size-3.5" />
      <span className="sr-only">Filter column</span>
    </Button>
  )
}

/**
 * Faceted filter options for composing inside TableColumnActions.
 * Renders as inline searchable menu with checkboxes.
 *
 * @example
 * ```tsx
 * // Inside TableColumnActions
 * <TableColumnActions column={column}>
 *   <TableColumnFacetedFilterOptions
 *     column={column}
 *     options={[{ label: "Active", value: "active" }]}
 *     multiple
 *   />
 * </TableColumnActions>
 * ```
 */
export function TableColumnFacetedFilterOptions<TData extends RowData, TValue>({
  column,
  title,
  options = [],
  onValueChange,
  multiple = true,
  withSeparator = true,
}: {
  column: DataTableColumn<TData, TValue>
  title?: string
  options?: Option[]
  onValueChange?: (value: string[] | undefined) => void
  /** Whether to allow multiple selections. Defaults to true. */
  multiple?: boolean
  /** Whether to render a separator before the options. Defaults to true. */
  withSeparator?: boolean
}) {
  const { selectedValues, hasFilter, onItemSelect, onReset } =
    useTableFacetedFilter({
      column: column as DataTableColumn<TData, unknown>,
      onValueChange,
      multiple,
    })

  const derivedTitle = useDerivedColumnTitle(column, column.id, title)
  const labelText = multiple ? "Column Multi Select" : "Column Select"
  const tooltipText = multiple
    ? "Select multiple options to filter"
    : "Select a single option to filter"

  return (
    <>
      {withSeparator && <DropdownMenuSeparator />}
      <DropdownMenuGroup>
        <DropdownMenuLabel className="flex items-center justify-between text-xs font-normal text-muted-foreground">
          <span>{labelText}</span>
          <Tooltip delay={TABLE_TOOLTIP_DELAY_MS}>
            <TooltipTrigger
              render={
                <CircleHelp tabIndex={-1} className="size-3.5 cursor-help" />
              }
            />
            <TooltipContent side="right">
              {tooltipText}
              {derivedTitle && ` - ${derivedTitle}`}
            </TooltipContent>
          </Tooltip>
        </DropdownMenuLabel>
        {/* Plain content, not an item. UI SDK's menu runs typeahead and Space on
            every key typed inside it: keep keys in the fields (Escape and Tab
            still reach it). */}
        <div
          onKeyDown={event => {
            if (event.key !== "Escape" && event.key !== "Tab")
              event.stopPropagation()
          }}
          // UI SDK's menu focuses itself when the pointer leaves it while an
          // item is highlighted: keep focus in the field being typed in.
          onBlur={event => {
            const menu = event.currentTarget.closest('[role="menu"]')
            if (menu && event.relatedTarget === menu) event.target.focus()
          }}
        >
          <TableFacetedFilterContent
            title={derivedTitle}
            options={options}
            selectedValues={selectedValues}
            hasFilter={hasFilter}
            onItemSelect={onItemSelect}
            onReset={onReset}
            multiple={multiple}
          />
        </div>
      </DropdownMenuGroup>
    </>
  )
}

/**
 * Standalone faceted filter menu for column headers.
 * Shows a filter button that opens a popover with filter options.
 *
 * @example
 * ```tsx
 * // Standalone usage
 * <TableColumnFacetedFilterMenu
 *   column={column}
 *   options={[{ label: "Active", value: "active" }]}
 * />
 * ```
 */
export function TableColumnFacetedFilterMenu<TData extends RowData, TValue>({
  column,
  table,
  title,
  options,
  onValueChange,
  multiple,
  limitToFilteredRows,
  dynamicCounts = true,
  precomputedOptions,
  ...props
}: Omit<
  React.ComponentProps<typeof TableFacetedFilter>,
  "column" | "children" | "options"
> & {
  column: DataTableColumn<TData, TValue>
  table?: DataTableInstance<TData>
  title?: string
  options?: React.ComponentProps<typeof TableFacetedFilter>["options"]
  /**
   * If true, only show options that exist in the currently filtered rows.
   * If false, show all options from the entire dataset.
   * @default !multiple (true for single-select, false for multi-select)
   */
  limitToFilteredRows?: boolean
  /**
   * Whether to update counts based on other active filters.
   * @default true
   */
  dynamicCounts?: boolean
  /**
   * Precomputed options map from DataTableProvider context. When provided,
   * skips per-column option generation.
   */
  precomputedOptions?: Record<string, Option[]>
}) {
  // Default: multi-select shows all options, single-select filters to visible rows
  limitToFilteredRows ??= !multiple

  // A column's own selected values must never be narrowed or count-0 hidden
  // away — otherwise a selection excluded by another filter disappears from
  // its own facet and can't be un-checked. Memoized on the filter value: a
  // fresh Set every render re-ran the row walks below on any table change.
  const filterValue = column.getFilterValue()
  const selectedValues = React.useMemo(
    () => extractFilterSelectedValues(filterValue),
    [filterValue],
  )

  const derivedTitle = useDerivedColumnTitle(column, column.id, title)

  // Auto-generate options from column meta (works for select/multiSelect variants).
  // Use precomputed batch when available to avoid per-column row scans.
  const needsPerColumnGeneration = !precomputedOptions
  const perColumnOptions = useGeneratedOptionsForColumn(
    table as DataTableInstance<TData>,
    needsPerColumnGeneration ? column.id : "__noop__",
    { limitToFilteredRows, dynamicCounts },
  )
  const generatedOptions = precomputedOptions?.[column.id] ?? perColumnOptions

  /**
   * REACTIVITY FIX: Extract row model references outside memos so that when
   * async data arrives, the new rows array reference triggers memo recomputation.
   * Without this, `table` reference is stable across data changes and memos
   * would return stale (empty) results after initial render with no data.
   *
   * The memos below key on these rows, never on `table`: `table` changes
   * identity on every state change (row selection, sizing, pinning), and
   * keying on it re-walked every row each time.
   */
  const coreRows = table?.getCoreRowModel().rows
  const filteredRows = table?.getFilteredRowModel().rows

  // Fallback: generate options from row data for any variant (text, boolean, etc.)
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
  const fallbackOptions = React.useMemo((): Option[] => {
    if (!coreRows || !column) return []

    const meta = column.columnDef.meta
    const autoOptionsFormat =
      (meta as Record<string, unknown>)?.autoOptionsFormat ?? true
    const showCounts = (meta as Record<string, unknown>)?.showCounts ?? true
    // Same label rule as the toolbar filter: a per-column formatter wins.
    const formatOptionLabel = meta?.formatOptionLabel

    // optionRows used for the list of options
    const optionRows = limitToFilteredRows ? filteredRows : coreRows

    // countRows used for the counts
    const countRows = dynamicCounts ? filteredRows : coreRows

    if (!optionRows || !countRows) return []

    const valueCounts = new Map<string, number>()

    // Determine the set of available options
    const availableOptions = new Set<string>()
    optionRows.forEach(row => {
      const raw = row.getValue(column.id) as unknown
      const values: unknown[] = Array.isArray(raw) ? raw : [raw]
      values.forEach(v => {
        if (v != null) {
          const s = String(v)
          if (s) availableOptions.add(s)
        }
      })
    })

    // Calculate counts for available options
    countRows.forEach(row => {
      const raw = row.getValue(column.id) as unknown
      // A Set: a row whose array repeats a value counts once for it (#409).
      const values: unknown[] = Array.isArray(raw) ? [...new Set(raw)] : [raw]
      values.forEach(v => {
        if (v != null) {
          const s = String(v)
          if (availableOptions.has(s)) {
            valueCounts.set(s, (valueCounts.get(s) || 0) + 1)
          }
        }
      })
    })

    // If static options exist in meta with augment strategy, use them with counts
    const metaOptions = (meta as Record<string, unknown>)?.options as
      Option[] | undefined
    const mergeStrategy = (meta as Record<string, unknown>)?.mergeStrategy as
      string | undefined

    if (metaOptions && metaOptions.length > 0 && mergeStrategy === "augment") {
      return metaOptions
        .filter(
          opt =>
            !limitToFilteredRows ||
            availableOptions.has(opt.value) ||
            selectedValues.has(opt.value),
        )
        .map(opt => ({
          ...opt,
          count: showCounts ? (valueCounts.get(opt.value) ?? 0) : undefined,
        }))
    }

    if (metaOptions && metaOptions.length > 0) {
      return limitToFilteredRows
        ? metaOptions.filter(
            opt =>
              availableOptions.has(opt.value) || selectedValues.has(opt.value),
          )
        : metaOptions
    }

    const fallbackValues = limitToFilteredRows
      ? new Set([...availableOptions, ...selectedValues])
      : availableOptions
    return Array.from(fallbackValues)
      .map(value => ({
        label: formatOptionLabel
          ? formatOptionLabel(value)
          : autoOptionsFormat
            ? formatLabel(value)
            : value,
        value,
        count: showCounts ? valueCounts.get(value) || 0 : undefined,
      }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [
    column,
    limitToFilteredRows,
    dynamicCounts,
    coreRows,
    filteredRows,
    selectedValues,
  ])

  /**
   * Enrich caller-supplied `options` with live counts and (optionally) narrow
   * them to values that exist in the current row set. Mirrors the row-set
   * split used by `fallbackOptions` so explicit and generated paths stay
   * consistent — without this, `dynamicCounts` was silently ignored whenever
   * a caller passed their own options.
   */
  const enrichedCallerOptions = React.useMemo(() => {
    if (!options) return null
    // Preserve the original `options ?? ...` semantics: an explicit empty
    // array still wins over generated/fallback options.
    if (options.length === 0 || !coreRows || !column) return options

    const showCounts =
      (column.columnDef.meta as Record<string, unknown>)?.showCounts ?? true

    // Caller-supplied options are never narrowed — the caller is the source
    // of truth for which values can ever appear (e.g. server-side tables
    // pass the full static option list every render). Narrowing here would
    // hide cross-filter pivots.
    if (!showCounts) {
      return options.map(opt => ({ ...opt, count: undefined }))
    }

    const countRows = dynamicCounts ? filteredRows : coreRows
    const valueCounts = new Map<string, number>()
    if (countRows) {
      countRows.forEach(row => {
        const raw = row.getValue(column.id) as unknown
        // A Set: a row whose array repeats a value counts once for it (#409).
        const values: unknown[] = Array.isArray(raw) ? [...new Set(raw)] : [raw]
        values.forEach(v => {
          if (v != null) {
            const s = String(v)
            valueCounts.set(s, (valueCounts.get(s) || 0) + 1)
          }
        })
      })
    }

    /**
     * Cross-filter narrowing default — caller-supplied `count` wins (server-
     * side tables compute true cross-filter counts on the server; client-
     * derived `valueCounts` only sees the current page). After merging,
     * options with explicit `count: 0` are hidden so server-side tables get
     * automatic cross-filter narrowing without each caller writing a helper.
     *
     * Opt-out: pass `count: undefined` (or omit it) on options you want
     * visible regardless. Pure label-only callers (no counts anywhere) are
     * unaffected — `valueCounts` falls back to client rows.
     */
    return options
      .map(opt => ({
        ...opt,
        count: opt.count ?? valueCounts.get(opt.value) ?? 0,
      }))
      .filter(opt => opt.count !== 0 || selectedValues.has(opt.value))
  }, [options, column, dynamicCounts, coreRows, filteredRows, selectedValues])

  const resolvedOptions =
    enrichedCallerOptions ??
    (generatedOptions.length > 0 ? generatedOptions : fallbackOptions)

  return (
    <TableFacetedFilter
      column={column}
      title={derivedTitle}
      options={resolvedOptions}
      multiple={multiple}
      onValueChange={onValueChange}
      {...props}
    >
      <TableColumnFilterTrigger column={column} />
    </TableFacetedFilter>
  )
}

TableColumnFacetedFilterOptions.displayName = "TableColumnFacetedFilterOptions"
TableColumnFacetedFilterMenu.displayName = "TableColumnFacetedFilterMenu"
