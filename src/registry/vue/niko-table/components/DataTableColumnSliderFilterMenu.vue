<script setup lang="ts">
/** A button in the header that opens a slider for the column's range. */
import TableColumnSliderFilterMenu from "../filters/TableColumnSliderFilterMenu.vue"
import { useColumnHeader } from "../lib/use-column-header"
import type { SliderFilterEmits, SliderFilterProps } from "../types"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = defineProps<SliderFilterProps>()
const emit = defineEmits<SliderFilterEmits>()
const header = useColumnHeader()
</script>

<template>
  <TableColumnSliderFilterMenu
    v-bind="props"
    :column="header.column"
    @value-change="emit('valueChange', $event)"
  />
</template>
