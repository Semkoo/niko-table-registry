<script setup lang="ts">
/** A slider for the column's range, for `DataTableColumnActions`. */
import TableColumnSliderFilterOptions from "../filters/TableColumnSliderFilterOptions.vue"
import { useColumnHeader } from "../lib/use-column-header"
import type { SliderFilterEmits, SliderFilterProps } from "../types"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = withDefaults(
  defineProps<SliderFilterProps & { withSeparator?: boolean }>(),
  { withSeparator: true },
)
const emit = defineEmits<SliderFilterEmits>()
const header = useColumnHeader()
</script>

<template>
  <TableColumnSliderFilterOptions
    v-bind="props"
    :column="header.column"
    @value-change="emit('valueChange', $event)"
  />
</template>
