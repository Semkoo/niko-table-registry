<script setup lang="ts">
/**
 * Resets the search, the filters and the sort. Hidden when there is nothing
 * to reset.
 *
 * @example
 * <DataTableClearFilter :enable-reset-sorting="false">Clear all</DataTableClearFilter>
 */
import type { HTMLAttributes } from "vue"
import TableClearFilter from "../filters/TableClearFilter.vue"
import { useDataTable } from "../lib/use-data-table"
import type { TableClearFilterProps } from "../types"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = withDefaults(
  defineProps<TableClearFilterProps & { class?: HTMLAttributes["class"] }>(),
  {
    variant: undefined,
    size: undefined,
    showIcon: true,
    enableResetColumnFilters: true,
    enableResetGlobalFilter: true,
    enableResetSorting: true,
    excludeColumnIds: undefined,
  },
)
const { table } = useDataTable()
</script>

<template>
  <TableClearFilter v-bind="props" :table="table">
    <template v-if="$slots.default" #default><slot /></template>
  </TableClearFilter>
</template>
