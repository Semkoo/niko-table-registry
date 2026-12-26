<script setup lang="ts">
/** The pin choices, for `DataTableColumnActions`. */
import TableColumnPinOptions from "../filters/TableColumnPinOptions.vue"
import { useColumnHeader } from "../lib/use-column-header"

const props = withDefaults(defineProps<{ withSeparator?: boolean }>(), {
  withSeparator: true,
})
const header = useColumnHeader()
</script>

<template>
  <TableColumnPinOptions v-bind="props" :column="header.column" />
</template>
