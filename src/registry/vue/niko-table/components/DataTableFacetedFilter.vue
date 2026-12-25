<script setup lang="ts">
/**
 * Filters a column by picking from its values. The options and their counts
 * come from the rows, unless you pass `options`.
 *
 * @example
 * <DataTableFacetedFilter accessor-key="category" />
 * <DataTableFacetedFilter accessor-key="brand" title="Brand" multiple />
 */
import TableFacetedFilter from "../filters/TableFacetedFilter.vue"
import { useTableColumn } from "../lib/use-table-column"
import type { FacetedFilterEmits, FacetedFilterProps } from "../types"

defineOptions({ tableFeatures: { enableFilters: true } })

// The defaults keep these unset when left out: Vue makes them `false`.
const {
  accessorKey,
  showCounts = undefined,
  dynamicCounts = undefined,
  limitToFilteredRows = undefined,
  ...filterProps
} = defineProps<
  FacetedFilterProps & {
    /** The column to filter: its `accessorKey` or `id`. */
    accessorKey: string
  }
>()

const emit = defineEmits<FacetedFilterEmits>()

const { table, column } = useTableColumn(() => accessorKey)
</script>

<template>
  <TableFacetedFilter
    v-if="column"
    v-bind="filterProps"
    :show-counts="showCounts"
    :dynamic-counts="dynamicCounts"
    :limit-to-filtered-rows="limitToFilteredRows"
    :column="column"
    :table="table"
    @value-change="emit('valueChange', $event)"
  >
    <template v-if="$slots.trigger" #trigger><slot name="trigger" /></template>
  </TableFacetedFilter>
</template>
