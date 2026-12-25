import { computed } from "vue"
import type { RowData } from "@tanstack/vue-table"
import type { DataTableColumn, SliderFilterProps } from "../types"
import { rangeFilterValue } from "./filter-functions"
import { getSliderRange } from "./slider-range"

type Range = [min: number, max: number]

/** A stored `[min, max]`, whose numbers may be text (from a URL). */
function toRange(value: unknown): Range | undefined {
  return Array.isArray(value) &&
    value.length === 2 &&
    value.every(end => typeof end === "string" || typeof end === "number")
    ? [Number(value[0]), Number(value[1])]
    : undefined
}

/** What a slider filter works with: its limits, its range, and how to set it. */
export function useSliderFilter<TData extends RowData, TValue>(
  props: SliderFilterProps & { column: DataTableColumn<TData, TValue> },
) {
  const meta = computed(() => props.column.columnDef.meta)
  const unit = computed(() => props.unit ?? meta.value?.unit)

  /** `range`, then `min` and `max`, then the column's, then the rows'. */
  const limits = computed(() => {
    const { min, max, step } = props
    const set =
      props.range ??
      (min !== undefined && max !== undefined ? [min, max] : meta.value?.range)
    if (set) {
      return getSliderRange({
        min: set[0]!,
        max: set[1]!,
        step,
        fromData: false,
      })
    }
    const found = props.column.getFacetedMinMaxValues()
    return found?.[0] != null && found[1] != null
      ? getSliderRange({
          min: Number(found[0]),
          max: Number(found[1]),
          step,
          fromData: true,
        })
      : getSliderRange({ min: 0, max: 100, step, fromData: false })
  })

  /** The filter's range, or `undefined` while it is off. */
  const filter = computed(() =>
    toRange(rangeFilterValue(props.column.getFilterValue())),
  )
  const range = computed<Range>(
    () => filter.value ?? [limits.value.min, limits.value.max],
  )

  function setFilter(value: Range | undefined) {
    props.column.setFilterValue(value)
    props.onValueChange?.(value)
  }

  return { unit, limits, filter, range, setFilter }
}
