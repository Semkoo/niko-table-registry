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

import type { RowData } from "@tanstack/react-table"
import type { DataTableInstance, DataTableRow } from "../types"

import { getFilteredRowsExcludingColumn } from "./filter-rows"
import { formatLabel } from "./format"
import type { Option } from "../types"

export interface BuildFacetedOptionsConfig {
  /**
   * If provided, these options are the source of truth and the returned list
   * is a subset of them (optionally narrowed by `limitToFilteredRows` and
   * enriched with live counts).
   *
   * If omitted, options are derived from the rows themselves — useful for
   * columns that are not declared as `select`/`multiSelect` variants but are
   * still being used with a faceted filter (boolean, text, etc.).
   */
  staticOptions?: Option[]
  /**
   * Narrow the returned options to values that exist in rows passing every
   * *other* active filter (the current column's own filter is excluded).
   */
  limitToFilteredRows: boolean
  /**
   * Compute counts against filtered rows (again, excluding the current
   * column's filter) rather than against the full core row model.
   */
  dynamicCounts: boolean
  /**
   * When false, `count` is stripped from the output for a consistent shape.
   */
  showCounts: boolean
  /**
   * When deriving options from rows, run labels through `formatLabel` (title
   * case etc.). Ignored when `staticOptions` is provided — callers' labels
   * are always preserved as-is.
   */
  autoOptionsFormat: boolean
  /**
   * Optional per-column label formatter. Wins over `autoOptionsFormat` when
   * present. Receives the stringified row value, returns the display label.
   * Ignored when `staticOptions` is provided.
   */
  formatOptionLabel?: (value: string) => string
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
 * Pure builder for the option list surfaced by a faceted filter. Handles
 * both explicit `staticOptions` (narrow + enrich with counts) and
 * row-derived options. Plain function (not a hook) so the wrapper can
 * gate it behind a single `useMemo`.
 */
export function buildFacetedOptions<TData extends RowData>(
  table: DataTableInstance<TData>,
  coreRows: DataTableRow<TData>[],
  accessorKey: string,
  columnFilters: Array<{ id: string; value: unknown }>,
  globalFilter: unknown,
  config: BuildFacetedOptionsConfig,
): Option[] {
  const {
    staticOptions,
    limitToFilteredRows,
    dynamicCounts,
    showCounts,
    autoOptionsFormat,
    formatOptionLabel,
  } = config

  // Fast path: explicit options, no narrowing, no counts — just normalize the
  // shape so every return path of this function looks the same to callers.
  if (staticOptions && !limitToFilteredRows && !showCounts) {
    return staticOptions.map(opt => ({ ...opt, count: undefined }))
  }

  // Only compute the filtered row subset if at least one flag actually needs
  // it. This avoids the cost of `getFilteredRowsExcludingColumn` when the
  // caller has opted out of both narrowing and dynamic counts.
  const needsFilteredRows = limitToFilteredRows || dynamicCounts
  const filteredRows = needsFilteredRows
    ? getFilteredRowsExcludingColumn(
        table,
        coreRows,
        accessorKey,
        columnFilters,
        globalFilter,
      )
    : coreRows

  const optionRows = limitToFilteredRows ? filteredRows : coreRows
  const countRows = dynamicCounts ? filteredRows : coreRows

  // Collect the set of values present in `optionRows`. Used for narrowing
  // static options and for producing the auto-derived option list.
  const availableValues = collectRowValues(optionRows, accessorKey)

  // The column's own currently-selected values must never be narrowed away:
  // otherwise a selection that another filter excludes (e.g. Brand=Apple while
  // Category=Clothing) vanishes from its own facet — the pill disappears and
  // the value can't be un-checked, even though the filter is still applied.
  const selectedValues = getSelectedValues(columnFilters, accessorKey)
  const keepValue = (value: string) =>
    availableValues.has(value) || selectedValues.has(value)

  // Build the base option list (no counts yet).
  let baseOptions: Option[]
  if (staticOptions) {
    baseOptions = limitToFilteredRows
      ? staticOptions.filter(opt => keepValue(opt.value))
      : staticOptions
  } else {
    const optionValues = limitToFilteredRows
      ? new Set([...availableValues, ...selectedValues])
      : availableValues
    baseOptions = Array.from(optionValues)
      .map(value => ({
        value,
        label: formatOptionLabel
          ? formatOptionLabel(value)
          : autoOptionsFormat
            ? formatLabel(value)
            : value,
      }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }

  if (!showCounts) {
    return baseOptions.map(opt => ({ ...opt, count: undefined }))
  }

  // Scope counts to baseOptions values up-front so every returned option
  // has a count and every count maps to a returned option.
  const targetValues = new Set(baseOptions.map(opt => opt.value))
  const valueCounts = new Map<string, number>()
  for (const row of countRows) {
    const raw = row.getValue(accessorKey) as unknown
    // A Set: a row whose array repeats a value counts once for it (#409).
    const values: Iterable<unknown> = Array.isArray(raw) ? new Set(raw) : [raw]
    for (const v of values) {
      if (v == null) continue
      const str = String(v)
      if (!str) continue
      if (targetValues.has(str)) {
        valueCounts.set(str, (valueCounts.get(str) ?? 0) + 1)
      }
    }
  }

  return baseOptions.map(opt => ({
    ...opt,
    // Prefer a caller-supplied count over the row-derived one. On a server-side
    // table the rows are only the current page, so the caller passes true
    // server-computed facet counts; keep them. Options without a count fall
    // back to the row-derived value. Matches the header-funnel path.
    count: opt.count ?? valueCounts.get(opt.value) ?? 0,
  }))
}

/**
 * Extract the set of selected values from a single column's filter value,
 * tolerating every shape it can take: the `ExtendedColumnFilter` object written
 * by the faceted control and the advanced menu (`{ value: string | string[] }`),
 * and the legacy bare array / scalar.
 */
export function extractFilterSelectedValues(rawValue: unknown): Set<string> {
  let raw = rawValue
  if (raw && typeof raw === "object" && !Array.isArray(raw) && "value" in raw) {
    raw = (raw as { value: unknown }).value
  }
  if (raw == null || raw === "") return new Set()

  const values = Array.isArray(raw) ? raw : [raw]
  return new Set(values.filter(v => v != null && v !== "").map(String))
}

function getSelectedValues(
  columnFilters: Array<{ id: string; value: unknown }>,
  accessorKey: string,
): Set<string> {
  const entry = columnFilters.find(filter => filter.id === accessorKey)
  return entry ? extractFilterSelectedValues(entry.value) : new Set()
}

function collectRowValues<TData extends RowData>(
  rows: DataTableRow<TData>[],
  accessorKey: string,
): Set<string> {
  const set = new Set<string>()
  for (const row of rows) {
    const raw = row.getValue(accessorKey) as unknown
    const values: unknown[] = Array.isArray(raw) ? raw : [raw]
    for (const v of values) {
      if (v == null) continue
      const str = String(v)
      if (str) set.add(str)
    }
  }
  return set
}
