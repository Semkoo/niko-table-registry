<script setup lang="ts">
/** The "Group by" choice, for `DataTableColumnActions`. */
import TableColumnGroupOptions from "../filters/TableColumnGroupOptions.vue"
import { useColumnHeader } from "../lib/use-column-header"
import { useTableFeature } from "../lib/use-table-feature"

defineOptions({
  tableFeatures: { enableGrouping: true, enableExpanding: true },
})

const props = withDefaults(defineProps<{ withSeparator?: boolean }>(), {
  withSeparator: true,
})
useTableFeature()
const header = useColumnHeader()
</script>

<template>
  <TableColumnGroupOptions v-bind="props" :column="header.column" />
</template>
