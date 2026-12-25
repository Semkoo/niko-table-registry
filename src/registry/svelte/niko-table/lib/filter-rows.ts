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

import type { RowData } from "@tanstack/svelte-table"
import type { DataTableInstance, DataTableRow } from "../types.js"

/**
 * Get filtered rows excluding a specific column's filter.
 * This is useful when generating options for a column - we want to see
 * options that exist in the filtered dataset (from other filters) but
 * not be limited by the current column's own filter.
 */
export function getFilteredRowsExcludingColumn<TData extends RowData>(
  table: DataTableInstance<TData>,
  coreRows: DataTableRow<TData>[],
  excludeColumnId: string,
  columnFilters: Array<{ id: string; value: unknown }>,
  globalFilter: unknown,
): DataTableRow<TData>[] {
  // Filter out the current column's filter
  const otherFilters = columnFilters.filter(
    filter => filter.id !== excludeColumnId,
  )

  // If no filters to apply (excluding the current column), return core rows
  if (otherFilters.length === 0 && !globalFilter) {
    return coreRows
  }

  // The table already ran these filters, and each row says which ones it
  // passed. Unless the arguments are older than the table (callers defer them),
  // or it leaves the filtering to a server.
  const { atoms, options } = table
  const state = {
    columnFilters: atoms.columnFilters?.get(),
    globalFilter: atoms.globalFilter?.get(),
  }
  if (
    columnFilters === state.columnFilters &&
    globalFilter === state.globalFilter &&
    coreRows === table.getCoreRowModel().rows &&
    !options.manualFiltering &&
    !options.getSubRows
  ) {
    const { rows } = table.getFilteredRowModel()
    if (otherFilters.length === columnFilters.length) return rows
    const ids = [...otherFilters.map(filter => filter.id), "__global__"]
    return coreRows.filter(row =>
      ids.every(id => row.columnFilters[id] !== false),
    )
  }

  // What to check, worked out once and not once per row, as TanStack does.
  // Its own filter functions expect a prepared value (`resolveFilterValue`).
  const leafColumns = table.getAllLeafColumns()
  const checks = otherFilters.flatMap(({ id, value }) => {
    // A filter can have no column here (one resolved by a server): skip it.
    // Not through `table.getColumn`, which warns about an unknown id.
    const filterFn = leafColumns.find(c => c.id === id)?.getFilterFn()
    const prepared = filterFn?.resolveFilterValue?.(value) ?? value
    return filterFn ? [{ id, value: prepared, filterFn }] : []
  })
  const searchFn = globalFilter ? table.getGlobalFilterFn() : undefined
  const search = searchFn?.resolveFilterValue?.(globalFilter) ?? globalFilter
  const searched = searchFn
    ? leafColumns.filter(column => column.getCanGlobalFilter())
    : []
  const noMeta = () => {}

  return coreRows.filter(
    row =>
      checks.every(({ id, value, filterFn }) =>
        filterFn(row, id, value, noMeta),
      ) &&
      (!searchFn ||
        searched.length === 0 ||
        searched.some(({ id }) => searchFn(row, id, search, noMeta))),
  )
}

/**
 * How many rows have each value of a column, by the value as text: one walk
 * that gives the options and their counts. A row whose array repeats a value
 * counts once for it (#409).
 */
export function countRowValues<TData extends RowData>(
  rows: DataTableRow<TData>[],
  columnId: string,
): Map<string, number> {
  const counts = new Map<string, number>()
  const count = (value: unknown) => {
    if (value === null || value === undefined) return
    const text = String(value)
    counts.set(text, (counts.get(text) ?? 0) + 1)
  }
  for (const row of rows) {
    const raw = row.getValue(columnId) as unknown
    if (Array.isArray(raw)) new Set(raw).forEach(count)
    else count(raw)
  }
  return counts
}
