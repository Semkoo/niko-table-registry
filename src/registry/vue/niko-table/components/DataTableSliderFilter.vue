<script setup lang="ts">
/**
 * Filters a column of numbers by a range. The ends come from the column's
 * `meta.range` or its rows, unless you set them.
 *
 * @example
 * <DataTableSliderFilter accessor-key="price" />
 * <DataTableSliderFilter accessor-key="rating" :min="1" :max="5" :step="0.5" />
 */
import { computed } from "vue"
import TableSliderFilter from "../filters/TableSliderFilter.vue"
import { useTableColumn } from "../lib/use-table-column"
import type { SliderFilterProps } from "../types"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = defineProps<
  SliderFilterProps & {
    /** The column to filter: its `accessorKey` or `id`. */
    accessorKey: string
  }
>()

const { column } = useTableColumn(() => props.accessorKey)
const filterProps = computed(() => {
  const rest: SliderFilterProps & { accessorKey?: string } = { ...props }
  delete rest.accessorKey
  return rest
})
</script>

<template>
  <TableSliderFilter v-if="column" v-bind="filterProps" :column="column">
    <template v-if="$slots.trigger" #trigger><slot name="trigger" /></template>
  </TableSliderFilter>
</template>
