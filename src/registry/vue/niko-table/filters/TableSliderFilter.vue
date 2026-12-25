<script setup lang="ts" generic="TData extends RowData, TValue">
/**
 * A button that opens a slider to filter a column of numbers by a range. Put
 * your own button in the `trigger` slot to replace the default one.
 */
import { computed } from "vue"
import type { RowData } from "@tanstack/vue-table"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { columnTitle } from "../lib/column-title"
import { toNumber } from "../lib/filter-functions"
import { cleanNumber } from "../lib/slider-range"
import { useSliderFilter } from "../lib/use-slider-filter"
import { useTableFeature } from "../lib/use-table-feature"
import type {
  DataTableColumn,
  SliderFilterEmits,
  SliderFilterProps,
} from "../types"
import TableFilterButton from "./TableFilterButton.vue"
import TableSliderFilterFields from "./TableSliderFilterFields.vue"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = defineProps<
  SliderFilterProps & { column: DataTableColumn<TData, TValue> }
>()
const emit = defineEmits<SliderFilterEmits>()

useTableFeature()

const { unit, filter, range } = useSliderFilter(props, value =>
  emit("valueChange", value),
)
const title = computed(() =>
  columnTitle(props.column, props.column.id, props.title),
)
const format = (value: number) =>
  value.toLocaleString(undefined, { maximumFractionDigits: 0 })

/** Rows in the range, among those the other filters leave. */
const matchCount = computed(() => {
  const [min, max] = range.value
  return props.column.getFacetedRowModel().rows.filter(row => {
    const cell = row.getValue(props.column.id)
    if (cell == null) return false // blank is not 0
    const value = cleanNumber(toNumber(cell))
    return value >= min && value <= max
  }).length
})
</script>

<template>
  <Popover>
    <PopoverTrigger as-child>
      <slot name="trigger">
        <TableFilterButton
          :title="title"
          :is-active="!!filter"
          @clear="filter = undefined"
        >
          <template v-if="filter">
            <Separator orientation="vertical" class="mx-0.5 h-4" />
            {{ format(filter[0]) }} - {{ format(filter[1]) }} {{ unit }}
          </template>
        </TableFilterButton>
      </slot>
    </PopoverTrigger>
    <PopoverContent align="start" class="gap-3">
      <div class="flex h-5 items-center justify-between gap-2">
        <p class="leading-5 font-medium">{{ title }}</p>
        <span
          class="inline-flex h-5 items-center justify-center rounded-sm bg-secondary px-1.5 text-xs leading-none font-normal text-secondary-foreground tabular-nums"
          >{{ matchCount }}</span
        >
      </div>
      <TableSliderFilterFields
        v-bind="props"
        @value-change="emit('valueChange', $event)"
      />
    </PopoverContent>
  </Popover>
</template>
