import type { RowData } from "@tanstack/svelte-table"
import type { DataTableColumn, SliderFilterProps } from "../types.js"
import { rangeFilterValue } from "../lib/filter-functions.js"
import { getSliderRange } from "../lib/slider-range.js"

type Range = [min: number, max: number]

/** A stored `[min, max]`, whose numbers may be text (from a URL). */
function toRange(value: unknown): Range | undefined {
  return Array.isArray(value) &&
    value.length === 2 &&
    value.every(end => typeof end === "string" || typeof end === "number")
    ? [Number(value[0]), Number(value[1])]
    : undefined
}

/**
 * What a slider filter works with. Set `filter` to change it. `from` gives the
 * piece's props.
 */
export function useSliderFilter<TData extends RowData, TValue>(
  from: () => SliderFilterProps & { column: DataTableColumn<TData, TValue> },
) {
  const props = $derived(from())
  const meta = $derived(props.column.columnDef.meta)

  /** `range`, then `min` and `max`, then the column's, then the rows'. */
  const limits = $derived.by(() => {
    const { min, max, step } = props
    const set =
      props.range ??
      (min !== undefined && max !== undefined ? [min, max] : meta?.range)
    if (set) {
      return getSliderRange({
        // Also `[100, 0]`: the slider would write a filter of its own.
        min: Math.min(...set),
        max: Math.max(...set),
        step,
        fromData: false,
      })
    }
    const found = props.column.getFacetedMinMaxValues?.()
    return found?.[0] != null && found[1] != null
      ? getSliderRange({
          min: Number(found[0]),
          max: Number(found[1]),
          step,
          fromData: true,
        })
      : getSliderRange({ min: 0, max: 100, step, fromData: false })
  })

  const filter = $derived(
    toRange(rangeFilterValue(props.column.getFilterValue?.())),
  )
  const range = $derived<Range>(filter ?? [limits.min, limits.max])

  return {
    get unit() {
      return props.unit ?? meta?.unit
    },
    get limits() {
      return limits
    },
    /** The filter's range, or `undefined` while it is off. */
    get filter() {
      return filter
    },
    set filter(value) {
      props.column.setFilterValue(value)
      props.onValueChange?.(value)
    },
    get range() {
      return range
    },
  }
}
