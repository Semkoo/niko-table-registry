<script setup lang="ts">
/**
 * Filters a column by picking from its values. The options and their counts
 * come from the rows, unless you pass `options`.
 *
 * @example
 * <DataTableFacetedFilter accessor-key="category" />
 * <DataTableFacetedFilter accessor-key="brand" title="Brand" multiple />
 */
import { computed, watchEffect } from "vue"
import TableFacetedFilter from "../filters/TableFacetedFilter.vue"
import { useDataTable } from "../lib/use-data-table"
import type { FacetedFilterProps } from "../types"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = withDefaults(
  defineProps<
    FacetedFilterProps & {
      /** The column to filter: its `accessorKey` or `id`. */
      accessorKey: string
    }
  >(),
  {
    showCounts: undefined,
    dynamicCounts: undefined,
    limitToFilteredRows: undefined,
  },
)

const { table } = useDataTable()
const column = computed(() =>
  table.getAllLeafColumns().find(({ id }) => id === props.accessorKey),
)
watchEffect(() => {
  if (!column.value) {
    console.warn(
      `Column with accessorKey "${props.accessorKey}" not found in table columns`,
    )
  }
})
const filterProps = computed(() => {
  const rest: FacetedFilterProps & { accessorKey?: string } = { ...props }
  delete rest.accessorKey
  return rest
})
</script>

<template>
  <TableFacetedFilter
    v-if="column"
    v-bind="filterProps"
    :column="column"
    :table="table"
  >
    <template v-if="$slots.trigger" #trigger><slot name="trigger" /></template>
  </TableFacetedFilter>
</template>
