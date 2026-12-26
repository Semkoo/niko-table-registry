<script setup lang="ts">
/** A button in the header with the column's sort choices. */
import type { HTMLAttributes } from "vue"
import type { SortIconVariant } from "../config/data-table"
import TableColumnSortMenu from "../filters/TableColumnSortMenu.vue"
import { useColumnHeader } from "../lib/use-column-header"
import { useDataTable } from "../lib/use-data-table"

defineOptions({ tableFeatures: { enableSorting: true } })

const props = defineProps<{
  class?: HTMLAttributes["class"]
  variant?: SortIconVariant
}>()
const header = useColumnHeader()
const { table } = useDataTable()
</script>

<template>
  <TableColumnSortMenu v-bind="props" :column="header.column" :table="table" />
</template>
