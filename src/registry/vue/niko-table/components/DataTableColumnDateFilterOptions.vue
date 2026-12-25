<script setup lang="ts">
/** A calendar to filter the column, for `DataTableColumnActions`. */
import TableColumnDateFilterOptions from "../filters/TableColumnDateFilterOptions.vue"
import { useColumnHeader } from "../lib/use-column-header"
import type { DateFilterProps } from "../types"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = withDefaults(
  defineProps<DateFilterProps & { withSeparator?: boolean }>(),
  { multiple: true, withSeparator: true },
)
const header = useColumnHeader()
</script>

<template>
  <TableColumnDateFilterOptions v-bind="props" :column="header.column" />
</template>
