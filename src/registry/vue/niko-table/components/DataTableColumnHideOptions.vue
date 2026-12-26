<script setup lang="ts">
/** The "Hide Column" choice, for `DataTableColumnActions`. */
import TableColumnHideOptions from "../filters/TableColumnHideOptions.vue"
import { useColumnHeader } from "../lib/use-column-header"

const props = withDefaults(defineProps<{ withSeparator?: boolean }>(), {
  withSeparator: true,
})
const header = useColumnHeader()
</script>

<template>
  <TableColumnHideOptions v-bind="props" :column="header.column" />
</template>
