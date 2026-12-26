import type { RowData } from "@tanstack/svelte-table"
import type { DataTableColumn, ExtendedColumnFilter, Option } from "../types.js"
import { extractFilterSelectedValues } from "../lib/build-faceted-options.js"
import {
  FILTER_OPERATORS,
  FILTER_VARIANTS,
  JOIN_OPERATORS,
} from "../lib/constants.js"

/**
 * The picks of a column's faceted filter, and how to change them. Read
 * `selectedValues` and `hasFilter` where you use them: they are getters.
 */
export function useTableFacetedFilter<TData extends RowData, TValue>({
  column,
  multiple,
  onChange,
}: {
  column: () => DataTableColumn<TData, TValue>
  multiple?: () => boolean | undefined
  onChange?: (value: string[] | undefined) => void
}) {
  const filterValue = $derived(column().getFilterValue())

  const selectedValues = $derived.by(() => {
    const value = filterValue as Partial<ExtendedColumnFilter<TData>>
    // "is not", "contains" and the like are not picks.
    const operator = Array.isArray(value) ? undefined : value?.operator
    const isPick =
      !operator ||
      operator === FILTER_OPERATORS.EQ ||
      operator === FILTER_OPERATORS.IN
    return isPick ? extractFilterSelectedValues(value) : new Set<string>()
  })

  function select(values: string[]) {
    const target = column()
    const isMultiple = multiple?.()
    const filter = {
      id: target.id as Extract<keyof TData, string>,
      value: isMultiple ? values : values[0]!,
      variant: isMultiple
        ? FILTER_VARIANTS.MULTI_SELECT
        : FILTER_VARIANTS.SELECT,
      operator: isMultiple ? FILTER_OPERATORS.IN : FILTER_OPERATORS.EQ,
      filterId: `faceted-${target.id}`,
      joinOperator: JOIN_OPERATORS.AND,
    } satisfies ExtendedColumnFilter<TData>
    const isEmpty = values.length === 0
    target.setFilterValue(isEmpty ? undefined : filter)
    onChange?.(isEmpty ? undefined : values)
  }

  return {
    get selectedValues() {
      return selectedValues
    },
    get hasFilter() {
      return filterValue != null
    },
    /** Picks an option, or drops it. */
    toggle({ value }: Option) {
      const others = multiple?.()
        ? [...selectedValues].filter(other => other !== value)
        : []
      select(selectedValues.has(value) ? others : [...others, value])
    },
    clear: () => select([]),
  }
}
