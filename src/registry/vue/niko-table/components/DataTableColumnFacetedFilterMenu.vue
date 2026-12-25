<script setup lang="ts">
/** A funnel button in the header, with the column's values to pick. */
import TableColumnFacetedFilterMenu from "../filters/TableColumnFacetedFilterMenu.vue"
import { useColumnHeader } from "../lib/use-column-header"
import { useDataTable } from "../lib/use-data-table"
import type { FacetedFilterProps } from "../types"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = withDefaults(defineProps<FacetedFilterProps>(), {
  showCounts: undefined,
  dynamicCounts: undefined,
  limitToFilteredRows: undefined,
})
const header = useColumnHeader()
const { table } = useDataTable()
</script>

<template>
  <TableColumnFacetedFilterMenu
    v-bind="props"
    :column="header.column"
    :table="table"
  />
</template>
