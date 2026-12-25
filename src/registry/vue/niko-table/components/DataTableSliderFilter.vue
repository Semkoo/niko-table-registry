<script setup lang="ts">
/**
 * Filters a column of numbers by a range. The ends come from the column's
 * `meta.range` or its rows, unless you set them.
 *
 * @example
 * <DataTableSliderFilter accessor-key="price" />
 * <DataTableSliderFilter accessor-key="rating" :min="1" :max="5" :step="0.5" />
 */
import TableSliderFilter from "../filters/TableSliderFilter.vue"
import { useTableColumn } from "../lib/use-table-column"
import type { SliderFilterEmits, SliderFilterProps } from "../types"

defineOptions({ tableFeatures: { enableFilters: true } })

const { accessorKey, ...filterProps } = defineProps<
  SliderFilterProps & {
    /** The column to filter: its `accessorKey` or `id`. */
    accessorKey: string
  }
>()

const emit = defineEmits<SliderFilterEmits>()

const { column } = useTableColumn(() => accessorKey)
</script>

<template>
  <TableSliderFilter
    v-if="column"
    v-bind="filterProps"
    :column="column"
    @value-change="emit('valueChange', $event)"
  >
    <template v-if="$slots.trigger" #trigger><slot name="trigger" /></template>
  </TableSliderFilter>
</template>
