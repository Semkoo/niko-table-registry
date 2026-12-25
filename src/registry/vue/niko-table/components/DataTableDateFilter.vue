<script setup lang="ts">
/**
 * Filters a column of dates by a day, or with `multiple` by a first and a last
 * day.
 *
 * @example
 * <DataTableDateFilter accessor-key="releaseDate" multiple />
 */
import { computed } from "vue"
import TableDateFilter from "../filters/TableDateFilter.vue"
import { useTableColumn } from "../lib/use-table-column"
import type { DateFilterProps, Option } from "../types"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = defineProps<
  DateFilterProps & {
    /** The column to filter: its `accessorKey` or `id`. */
    accessorKey: string
    /** Extra choices beside the calendar. `"empty"` finds rows with no date. */
    options?: Option[]
  }
>()

const { column } = useTableColumn(() => props.accessorKey)
const filterProps = computed(() => {
  const rest: DateFilterProps & { accessorKey?: string } = { ...props }
  delete rest.accessorKey
  return rest
})
</script>

<template>
  <TableDateFilter v-if="column" v-bind="filterProps" :column="column">
    <template v-if="$slots.trigger" #trigger><slot name="trigger" /></template>
  </TableDateFilter>
</template>
