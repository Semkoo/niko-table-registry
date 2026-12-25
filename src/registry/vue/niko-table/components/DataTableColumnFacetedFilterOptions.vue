<script setup lang="ts">
/** The column's values to pick, for `DataTableColumnActions`. */
import TableColumnFacetedFilterOptions from "../filters/TableColumnFacetedFilterOptions.vue"
import { useColumnHeader } from "../lib/use-column-header"
import { useDataTable } from "../lib/use-data-table"
import type { FacetedFilterEmits, FacetedFilterProps } from "../types"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = withDefaults(
  defineProps<FacetedFilterProps & { withSeparator?: boolean }>(),
  {
    multiple: true,
    withSeparator: true,
    showCounts: undefined,
    dynamicCounts: undefined,
    limitToFilteredRows: undefined,
  },
)
const emit = defineEmits<FacetedFilterEmits>()
const header = useColumnHeader()
const { table } = useDataTable()
</script>

<template>
  <TableColumnFacetedFilterOptions
    v-bind="props"
    :column="header.column"
    :table="table"
    @value-change="emit('valueChange', $event)"
  />
</template>
