<script setup lang="ts">
/**
 * A toolbar menu to sort by several columns and set which one comes first.
 *
 * @example
 * <DataTableSortMenu class="ml-auto" />
 */
import type { HTMLAttributes } from "vue"
import TableSortMenu from "../filters/TableSortMenu.vue"
import { useDataTable } from "../lib/use-data-table"
import type { TableSortMenuProps } from "../types"

defineOptions({ tableFeatures: { enableSorting: true } })

const props = defineProps<
  TableSortMenuProps & { class?: HTMLAttributes["class"] }
>()
const { table } = useDataTable()
</script>

<template>
  <TableSortMenu v-bind="props" :table="table" />
</template>
