/**
 * What the table and your server say to each other. All of it is plain JSON,
 * so it does not matter which server, database or language answers.
 */
import type { ColumnFiltersState, SortingState } from "@tanstack/svelte-table"
import type { GlobalFilter } from "#lib/components/niko-table/types.js"
import type { Product } from "./products.js"

export type ProductQuery = {
  /** The first page is 0. */
  page: number
  pageSize: number
  sorting: SortingState
  /**
   * The search text. While the filter menu joins rules with "or" it is
   * `{ filters, joinOperator, search? }`, with the text in `search`.
   */
  search: GlobalFilter
  /** All of these have to match. */
  columnFilters: ColumnFiltersState
}

export type ProductPage = {
  data: Product[]
  /** All the rows that match, on every page. */
  total: number
  /** What a filter can still offer, counted without that filter itself. */
  facets: {
    select: Record<string, { value: string; count: number }[]>
    range: Record<string, [number, number]>
  }
}
