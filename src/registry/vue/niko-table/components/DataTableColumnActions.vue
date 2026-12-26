<script setup lang="ts">
/**
 * One menu for a column's actions.
 *
 * @example
 * <DataTableColumnActions>
 *   <DataTableColumnSortOptions />
 *   <DataTableColumnHideOptions />
 * </DataTableColumnActions>
 */
import { computed, type HTMLAttributes } from "vue"
import TableColumnActions from "../filters/TableColumnActions.vue"
import { useOptionalColumnHeader } from "../lib/use-column-header"

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes["class"]
    label?: string
    /** Left out: on while the column is sorted or filtered. */
    isActive?: boolean
    align?: "start" | "center" | "end"
  }>(),
  { label: undefined, isActive: undefined, align: undefined },
)

const header = useOptionalColumnHeader()
const isActive = computed(
  () =>
    props.isActive ??
    !!(
      header?.column.getIsSorted?.() ||
      header?.column.getIsPinned?.() ||
      header?.column.getIsFiltered?.()
    ),
)
</script>

<template>
  <TableColumnActions v-bind="props" :is-active="isActive">
    <slot />
  </TableColumnActions>
</template>
