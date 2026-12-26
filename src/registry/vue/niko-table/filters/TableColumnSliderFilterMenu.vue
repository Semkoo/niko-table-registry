<script setup lang="ts" generic="TData extends RowData, TValue">
/** A button in a column's header that opens a slider for its range. */
import type { RowData } from "@tanstack/vue-table"
import { SlidersHorizontal } from "@lucide/vue"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import type {
  DataTableColumn,
  SliderFilterEmits,
  SliderFilterProps,
} from "../types"
import { useTableFeature } from "../lib/use-table-feature"
import TableColumnFilterTrigger from "./TableColumnFilterTrigger.vue"
import TableColumnSliderFilterOptions from "./TableColumnSliderFilterOptions.vue"

defineOptions({ tableFeatures: { enableFilters: true } })
useTableFeature()

const props = defineProps<
  SliderFilterProps & { column: DataTableColumn<TData, TValue> }
>()
const emit = defineEmits<SliderFilterEmits>()
</script>

<template>
  <Popover>
    <PopoverTrigger as-child>
      <TableColumnFilterTrigger :column="column">
        <SlidersHorizontal class="size-3.5" />
        <span class="sr-only">Filter by range</span>
      </TableColumnFilterTrigger>
    </PopoverTrigger>
    <PopoverContent align="end" class="w-56 p-0">
      <TableColumnSliderFilterOptions
        v-bind="props"
        :with-separator="false"
        @value-change="emit('valueChange', $event)"
      />
    </PopoverContent>
  </Popover>
</template>
