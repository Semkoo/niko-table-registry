import type { ColumnFiltersState } from "@tanstack/svelte-table"
import {
  FILTER_OPERATORS,
  FILTER_VARIANTS,
  JOIN_OPERATORS,
} from "#lib/components/niko-table/lib/constants.js"
import type { ExtendedColumnFilter } from "#lib/components/niko-table/types.js"
import type { Transaction, TransactionCategory } from "./transactions-data.js"

/** What is picked in the toolbar's filter for a column. */
export function pickedValues<T extends string>(
  filters: ColumnFiltersState,
  id: keyof Transaction,
) {
  const filter = filters.find(filter => filter.id === id)?.value as
    ExtendedColumnFilter<Transaction> | undefined
  return (Array.isArray(filter?.value) ? filter.value : []) as T[]
}

/** The same filter as the toolbar's, so that shows it too. */
export const categoryFilter = (category: TransactionCategory) => ({
  id: "category",
  value: {
    id: "category",
    value: [category],
    variant: FILTER_VARIANTS.MULTI_SELECT,
    operator: FILTER_OPERATORS.IN,
    filterId: "faceted-category",
    joinOperator: JOIN_OPERATORS.AND,
  },
})
