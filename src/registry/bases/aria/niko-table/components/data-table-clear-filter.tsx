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
import type { RowData } from "@tanstack/react-table"
import { useDataTable } from "../core/data-table-context"
import {
  TableClearFilter,
  type TableClearFilterProps,
} from "../filters/table-clear-filter"

type DataTableClearFilterProps<TData extends RowData> = Omit<
  TableClearFilterProps<TData>,
  "table"
>

/**
 * Context-aware clear filter button component that automatically gets the table from DataTableRoot context.
 * Automatically hides when there are no active filters to clear.
 *
 * @example - Clear all filters (default)
 * <DataTableClearFilter />
 *
 * @example - Only reset column filters, keep search
 * <DataTableClearFilter enableResetGlobalFilter={false} />
 *
 * @example - Only reset search, keep column filters
 * <DataTableClearFilter enableResetColumnFilters={false} />
 *
 * @example - Only reset sorting
 * <DataTableClearFilter enableResetColumnFilters={false} enableResetGlobalFilter={false} />
 *
 * @example - Custom styling and text
 * <DataTableClearFilter
 *   variant="ghost"
 *   size="sm"
 *   className="text-destructive"
 * >
 *   Clear All
 * </DataTableClearFilter>
 *
 * @example - Without icon
 * <DataTableClearFilter showIcon={false}>
 *   Reset Filters
 * </DataTableClearFilter>
 */
export function DataTableClearFilter<TData extends RowData>(
  props: DataTableClearFilterProps<TData>,
) {
  const { table } = useDataTable<TData>()
  return <TableClearFilter table={table} {...props} />
}

DataTableClearFilter.displayName = "DataTableClearFilter"
