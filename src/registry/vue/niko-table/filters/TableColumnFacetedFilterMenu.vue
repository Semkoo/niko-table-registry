<script setup lang="ts" generic="TData extends RowData, TValue">
/** A funnel button in a column's header, with the column's values to pick. */
import type { RowData } from "@tanstack/vue-table"
import type {
  DataTableColumn,
  DataTableInstance,
  FacetedFilterEmits,
  FacetedFilterProps,
} from "../types"
import TableColumnFilterTrigger from "./TableColumnFilterTrigger.vue"
import TableFacetedFilter from "./TableFacetedFilter.vue"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = withDefaults(
  defineProps<
    FacetedFilterProps & {
      column: DataTableColumn<TData, TValue>
      table: DataTableInstance<TData>
    }
  >(),
  {
    showCounts: undefined,
    dynamicCounts: undefined,
    limitToFilteredRows: undefined,
  },
)
const emit = defineEmits<FacetedFilterEmits>()
</script>

<template>
  <!-- A server sends a count of 0 for what its other filters rule out. -->
  <TableFacetedFilter
    v-bind="props"
    :hide-empty="!!options"
    @value-change="emit('valueChange', $event)"
  >
    <template #trigger><TableColumnFilterTrigger :column="column" /></template>
  </TableFacetedFilter>
</template>
