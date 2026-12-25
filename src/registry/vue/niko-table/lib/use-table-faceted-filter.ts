import { computed, toValue, type MaybeRefOrGetter } from "vue"
import type { RowData } from "@tanstack/vue-table"
import type { DataTableColumn, ExtendedColumnFilter, Option } from "../types"
import { extractFilterSelectedValues } from "./build-faceted-options"
import { FILTER_OPERATORS, FILTER_VARIANTS, JOIN_OPERATORS } from "./constants"

/** The picks of a column's faceted filter, and how to change them. */
export function useTableFacetedFilter<TData extends RowData, TValue>({
  column,
  multiple,
  onChange,
}: {
  column: MaybeRefOrGetter<DataTableColumn<TData, TValue>>
  multiple?: MaybeRefOrGetter<boolean | undefined>
  onChange?: (value: string[] | undefined) => void
}) {
  const filterValue = computed(() => toValue(column).getFilterValue())
  const hasFilter = computed(() => filterValue.value != null)

  const selectedValues = computed(() => {
    const value = filterValue.value as Partial<ExtendedColumnFilter<TData>>
    // "is not", "contains" and the like are not picks.
    const operator = Array.isArray(value) ? undefined : value?.operator
    const isPick =
      !operator ||
      operator === FILTER_OPERATORS.EQ ||
      operator === FILTER_OPERATORS.IN
    return isPick ? extractFilterSelectedValues(value) : new Set<string>()
  })

  function select(values: string[]) {
    const target = toValue(column)
    const isMultiple = toValue(multiple)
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

  /** Picks an option, or drops it. */
  function toggle({ value }: Option) {
    const selected = selectedValues.value
    const others = toValue(multiple)
      ? [...selected].filter(other => other !== value)
      : []
    select(selected.has(value) ? others : [...others, value])
  }

  return { selectedValues, hasFilter, toggle, clear: () => select([]) }
}
