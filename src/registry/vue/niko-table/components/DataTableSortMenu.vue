<script setup lang="ts">
/**
 * A toolbar menu to sort by several columns and set which one comes first.
 *
 * @example
 * <DataTableSortMenu class="ml-auto" />
 */
import type { HTMLAttributes } from "vue"
import type { ColumnSort } from "@tanstack/vue-table"
import TableSortMenu from "../filters/TableSortMenu.vue"
import { useDataTable } from "../lib/use-data-table"

defineOptions({ tableFeatures: { enableSorting: true } })

const props = defineProps<{ class?: HTMLAttributes["class"] }>()
const emit = defineEmits<{
  /** A change made in this menu. */
  sortingChange: [sorting: ColumnSort[]]
}>()
const { table } = useDataTable()
</script>

<template>
  <TableSortMenu
    v-bind="props"
    :table="table"
    @sorting-change="emit('sortingChange', $event)"
  />
</template>
