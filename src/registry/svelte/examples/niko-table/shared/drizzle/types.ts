import type { ColumnFiltersState, SortingState } from "@tanstack/svelte-table"

export type ProductQuery = {
  page: number
  pageSize: number
  sorting: SortingState
  search:
    | string
    | {
        filters: MenuFilter[]
        joinOperator: "or" | "mixed"
        search?: string // the search text next to the rules
      }
  columnFilters: ColumnFiltersState
  /** The browser's IANA time zone: date filters match its calendar days. */
  timeZone: string
}

/** A rule of the filter menu, as it arrives. */
export type MenuFilter = {
  id: string
  operator: string
  value: unknown
  joinOperator?: "and" | "or"
}
