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

import type { Component, Snippet } from "svelte"
import type { ClassValue } from "svelte/elements"
import {
  type Cell,
  type CellContext,
  type Column,
  type ColumnDef,
  type FilterFn,
  type Header,
  type HeaderContext,
  type Row,
  type RowData,
  type SvelteTable,
  type TableFeatures,
  type TableState,
} from "@tanstack/svelte-table"
import {
  JOIN_OPERATORS,
  FILTER_OPERATORS,
  FILTER_VARIANTS,
} from "./lib/constants.js"
import type { DataTableFeatures } from "./lib/data-table-features.js"

// ============================================================================
// TANSTACK SVELTE-TABLE MODULE AUGMENTATION
// ============================================================================
declare module "@tanstack/svelte-table" {
  // TypeScript requires an augmentation to repeat the original type parameters
  // verbatim (same names), so `TFeatures` / `TValue` stay declared even though
  // only `TData` is referenced below.
  /* eslint-disable @typescript-eslint/no-unused-vars */
  interface ColumnMeta<
    TFeatures extends TableFeatures,
    TData extends RowData,
    TValue,
  > {
    /**
     * Which column absorbs the leftover row width when column resizing is on
     * (needs `<DataTableColumnResize />`). Filling is ON BY DEFAULT — the first
     * non-pinned data column flexes automatically — so you rarely set this.
     *
     * - `true` overrides the default to flex THIS column instead (use when the
     *   first column isn't the one that should grow).
     * - `false` opts this column out of being auto-picked.
     *
     * The flex column renders with no width and absorbs the surplus, so every
     * other column keeps its `size` and a trailing actions/menu column pins to
     * the right edge. Pure layout — never touches `columnSizing`, so no
     * persistence side effects. Turn filling off for a whole table with
     * `TableMeta.disableFlexFill`.
     */
    flex?: boolean
    // Display
    label?: string
    placeholder?: string
    /** Help text, shown inside the column's slider filter. */
    description?: string

    // Filtering
    variant?: FilterVariant
    options?: Option[]
    range?: [number, number]
    /**
     * Automatically generate options for select/multiSelect columns if not provided.
     * When true and no static `options` exist, generation logic in the pieces may supply them.
     */
    autoOptions?: boolean
    /** Whether to automatically rename option labels using formatLabel. When false, uses raw value as label. */
    autoOptionsFormat?: boolean
    /**
     * Per-column label formatter applied when options are auto-derived from
     * row data. Receives the stringified row value and returns the display
     * label. Wins over `autoOptionsFormat` when present. Ignored when the
     * caller passes explicit `options`.
     */
    formatOptionLabel?: (value: string) => string
    /** Per-column override for showing counts (falls back to wrapper prop). */
    showCounts?: boolean
    /** Per-column override for using filtered rows for counts (falls back to wrapper prop). */
    dynamicCounts?: boolean
    /** Merge strategy override: preserve | augment | replace (falls back to wrapper prop). */
    mergeStrategy?: "preserve" | "augment" | "replace"

    // Formatting
    unit?: string
    icon?: Component
  }

  interface TableMeta<TFeatures extends TableFeatures, TData extends RowData> {
    /**
     * Turn off default flex fill for the whole table, so columns size to their
     * own widths and the table scrolls horizontally instead of stretching to
     * fill. Use for wide, many-column tables meant to scroll.
     *
     * Set it in the root's `options`: `{ meta: { disableFlexFill: true } }`.
     */
    disableFlexFill?: boolean
    joinOperator?: JoinOperator
    hasIndividualJoinOperators?: boolean
  }
  /* eslint-enable @typescript-eslint/no-unused-vars */
}

// ============================================================================
// CORE TYPES
// ============================================================================

export interface Option {
  label: string
  value: string
  count?: number
  icon?: Component
}

// ============================================================================
// FILTER TYPES
// ============================================================================

import type {
  FilterVariant as _FilterVariant,
  FilterOperator as _FilterOperator,
  JoinOperator as _JoinOperator,
} from "./lib/constants.js"

export type FilterVariant = _FilterVariant
export type FilterOperator = _FilterOperator
export type JoinOperator = _JoinOperator

/**
 * Extended column filter with additional metadata
 */
export interface ExtendedColumnFilter<TData> {
  id: Extract<keyof TData, string>
  value: string | string[]
  variant: FilterVariant
  operator: FilterOperator
  filterId: string
  joinOperator?: JoinOperator // Individual join operator for each filter
  // You can extend with additional properties if needed
}

/**
 * What `globalFilter` holds: the search text or, while the filter menu has OR
 * rules, `{ filters, joinOperator, search? }`, with the text next to them.
 * Read the text with `getSearchText` and set it with `withSearchText`.
 */
export type GlobalFilter = string | Record<string, unknown>

/**
 * Extended column sort (for URL state management)
 */
export interface ExtendedColumnSort<TData> {
  id: Extract<keyof TData, string>
  desc: boolean
  // You can extend with additional properties if needed
}

/**
 * Query keys for URL state management
 */
export interface QueryKeys {
  page?: string
  perPage?: string
  sort?: string
  filters?: string
  joinOperator?: string
  // Additional keys can be added as needed
}

// ============================================================================
// COLUMN DEFINITION
// ============================================================================

/**
 * Extended column definition for data table
 * Inherits all TanStack Table ColumnDef properties
 */
export type DataTableColumnDef<
  TData extends RowData,
  TValue = unknown,
> = ColumnDef<DataTableFeatures, TData, TValue> & {
  // You can extend with additional properties if needed
}

/**
 * Mixed column arrays (plain objects and `createDataTableColumnHelper` results).
 * Per-column `TValue` varies, so the array uses `any` the same way TanStack's
 * `columns` option does.
 */
export type DataTableColumns<TData extends RowData> = DataTableColumnDef<
  TData,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  any
>[]

// ============================================================================
// ROW TYPES
// ============================================================================

/**
 * Data table row type
 * Alias for TanStack Table Row
 */
export type DataTableRow<TData extends RowData> = Row<
  DataTableFeatures,
  TData
> & {
  // You can extend with additional properties if needed
}

export type DataTableColumn<TData extends RowData, TValue = unknown> = Column<
  DataTableFeatures,
  TData,
  TValue
>

export type DataTableHeader<TData extends RowData, TValue = unknown> = Header<
  DataTableFeatures,
  TData,
  TValue
>

export type DataTableCell<TData extends RowData, TValue = unknown> = Cell<
  DataTableFeatures,
  TData,
  TValue
>

/** What a column's `header` and `footer` functions receive. */
export type DataTableHeaderContext<
  TData extends RowData,
  TValue = unknown,
> = HeaderContext<DataTableFeatures, TData, TValue>

/** What a column's `cell` function receives. */
export type DataTableCellContext<
  TData extends RowData,
  TValue = unknown,
> = CellContext<DataTableFeatures, TData, TValue>

/** A column's `filterFn`, or the table's `globalFilterFn`. */
export type DataTableFilterFn<TData extends RowData> = FilterFn<
  DataTableFeatures,
  TData
>

/** The table's `initialState`: any part of its state. */
export type DataTableInitialState = Partial<TableState<DataTableFeatures>>

export type DataTableInstance<TData extends RowData> = SvelteTable<
  DataTableFeatures,
  TData
> & {
  // You can extend with additional properties if needed
}

// ============================================================================
// ROOT CONFIG
// ============================================================================

/**
 * `DataTableRoot`'s `config`. The pieces you compose turn features on by
 * themselves; set one here to force it.
 */
export interface DataTableConfig {
  enablePagination?: boolean
  enableFilters?: boolean
  enableSorting?: boolean
  enableRowSelection?: boolean
  enableMultiSort?: boolean
  enableGrouping?: boolean
  enableExpanding?: boolean
  enableColumnResizing?: boolean
  /**
   * Where a grouped column goes: to the front (`"reorder"`, the default),
   * nowhere (`"remove"`), or it stays (`false`).
   */
  groupedColumnMode?: false | "reorder" | "remove"

  // The server does it: the table only holds the state.
  manualSorting?: boolean
  manualPagination?: boolean
  manualFiltering?: boolean
  pageCount?: number

  initialPageSize?: number
  initialPageIndex?: number

  /** Go back to the first page when filters or sorting change. */
  autoResetPageIndex?: boolean
  /** Close every row when the rows change. */
  autoResetExpanded?: boolean
}

// ============================================================================
// PIECES
// ============================================================================

/** `DataTablePagination`'s props. */
export interface TablePaginationProps {
  class?: ClassValue
  pageSizeOptions?: number[]
  /**
   * Page size to switch to on mount. Leave it out when the size comes from the
   * URL or `bind:pagination` (set `config.initialPageSize` on the root instead).
   */
  defaultPageSize?: number
  /** Shows a skeleton. Defaults to the root's `isLoading`. */
  isLoading?: boolean
  /**
   * A page is on its way: no moving until it is here. The controls keep the
   * keyboard focus.
   */
  isFetching?: boolean
  disableNextPage?: boolean
  disablePreviousPage?: boolean
  /** All items on the server. Without it, the filtered rows are counted. */
  totalCount?: number
  onPageSizeChange?: (pageSize: number, pageIndex: number) => void
  /** A page number typed in the box. */
  onPageChange?: (pageIndex: number) => void
  onNextPage?: (pageIndex: number) => void
  onPreviousPage?: (pageIndex: number) => void
  /** The starting page size is set. */
  onPaginationReady?: () => void
}

/** `DataTableSearchFilter`'s props. */
export interface TableSearchFilterProps {
  /**
   * The search text, kept equal to the table's. Use `bind:value`. To clear it,
   * set it to `""`: `undefined` right after someone typed changes nothing.
   */
  value?: string
  placeholder?: string
  showClearButton?: boolean
  /**
   * How long to wait after the last letter before searching, in ms. The letter
   * itself always shows at once. Try 200 for a client-side table of more than
   * about 200,000 rows, or for a search your server does.
   * @default 0
   */
  debounceMs?: number
  /** Shows a spinner in place of the magnifier while results load. */
  isSearching?: boolean
  onValueChange?: (text: string) => void
}

/** `DataTableClearFilter`'s props. */
export interface TableClearFilterProps {
  variant?: "default" | "outline" | "ghost"
  size?: "default" | "sm" | "lg"
  showIcon?: boolean
  enableResetColumnFilters?: boolean
  enableResetGlobalFilter?: boolean
  enableResetSorting?: boolean
  /**
   * Columns whose filter is not the user's, like a tab kept in the column
   * filters. They neither show the button nor get cleared by it.
   */
  excludeColumnIds?: readonly string[]
  /** The text, in place of "Reset". */
  children?: Snippet
}

/** Your own button for a popover: spread `props` on it. */
export type TriggerSnippet = Snippet<[{ props: Record<string, unknown> }]>

/** `DataTableViewMenu`'s props. */
export interface TableViewMenuProps {
  /** Columns to list but keep on, such as ones with `enableHiding: false`. */
  lockedColumnIds?: string[]
  resetLabel?: string
  /** Shows a reset button in the menu. */
  onReset?: () => void
  onColumnVisibilityChange?: (columnId: string, isVisible: boolean) => void
  trigger?: TriggerSnippet
}

export interface FacetedOptionsProps {
  /** Your own options, in place of the column's or the rows' values. */
  options?: Option[]
  /** Pick several values. */
  multiple?: boolean
  /** Left out: the column's `meta.showCounts`, else on. */
  showCounts?: boolean
  /** Counts follow the other filters. Left out: `meta.dynamicCounts`, else on. */
  dynamicCounts?: boolean
  /**
   * Only offer values that rows passing the other filters have. Left out: on
   * for one pick, off for several.
   */
  limitToFilteredRows?: boolean
}

export interface FacetedFilterProps extends FacetedOptionsProps {
  class?: ClassValue
  /** Left out: the column's `meta.label`, else its id in words. */
  title?: string
  /** The picked values, or `undefined` when nothing is picked any more. */
  onValueChange?: (value: string[] | undefined) => void
}

export interface SliderFilterProps {
  class?: ClassValue
  /** Left out: the column's `meta.label`, else its id in words. */
  title?: string
  /**
   * The slider's ends. Left out: `min` and `max`, then the column's
   * `meta.range`, then the smallest and largest value in the rows.
   */
  range?: [number, number]
  /** Only together with `max`. */
  min?: number
  /** Only together with `min`. */
  max?: number
  /** Left out: picked from the size of the range. */
  step?: number
  /** Such as "$" or "km". Left out: the column's `meta.unit`. */
  unit?: string
  /** The new range, or `undefined` when the filter is cleared. */
  onValueChange?: (value: [number, number] | undefined) => void
}

export interface DateFilterProps {
  class?: ClassValue
  /** Left out: the column's `meta.label`, else its id in words. */
  title?: string
  /** Pick a first and a last day, in place of one day. */
  multiple?: boolean
}

/** What the filter menu and the inline filter take. */
export interface RuleEditorProps<TData> {
  /** The rules, as `bind:filters`. Left out: read from the table. */
  filters?: ExtendedColumnFilter<TData>[]
  /** Off: offer only a column's `meta.options`, never values from the rows. */
  autoOptions?: boolean
  /** A column's `meta.showCounts` wins. Left out: on. */
  showCounts?: boolean
  /** Counts follow the other filters. `meta.dynamicCounts` wins. Left out: on. */
  dynamicCounts?: boolean
  /** Only offer values that rows passing the other filters have. Left out: on. */
  limitToFilteredRows?: boolean
  /** The only columns to take options from the rows for. */
  includeColumns?: string[]
  /** Columns not to take options from the rows for. */
  excludeColumns?: string[]
  /** At most this many options for a column. */
  limitPerColumn?: number
  /**
   * For columns with `meta.options`: "preserve" (as they are), "augment" (add
   * counts) or "replace" (values from the rows). `meta.mergeStrategy` wins.
   */
  mergeStrategy?: "preserve" | "augment" | "replace"
}

// ============================================================================
// CONVENIENCE TYPE HELPERS
// ============================================================================

/**
 * Convenience type for accessing constant values with better type safety
 */
export type JoinOperatorValues = typeof JOIN_OPERATORS
export type FilterOperatorValues = typeof FILTER_OPERATORS
export type FilterVariantValues = typeof FILTER_VARIANTS

/**
 * Utility type to get the literal values from constant objects
 */
export type ValueOf<T> = T[keyof T]
