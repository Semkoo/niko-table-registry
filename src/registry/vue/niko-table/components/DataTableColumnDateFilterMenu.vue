<script setup lang="ts">
/** A button in the header that opens a calendar to filter the column. */
import TableColumnDateFilterMenu from "../filters/TableColumnDateFilterMenu.vue"
import { useColumnHeader } from "../lib/use-column-header"
import type { DateFilterProps } from "../types"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = withDefaults(defineProps<DateFilterProps>(), { multiple: true })
const header = useColumnHeader()
</script>

<template>
  <TableColumnDateFilterMenu v-bind="props" :column="header.column" />
</template>
