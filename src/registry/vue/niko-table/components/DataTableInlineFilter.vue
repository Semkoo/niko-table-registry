<script setup lang="ts" generic="TData extends RowData">
/**
 * The filter rules as chips in the toolbar. The default slot is the right end.
 *
 * @example
 * <DataTableInlineFilter><DataTableViewMenu /></DataTableInlineFilter>
 */
import type { HTMLAttributes } from "vue"
import type { RowData } from "@tanstack/vue-table"
import TableInlineFilter from "../filters/TableInlineFilter.vue"
import { useDataTable } from "../lib/use-data-table"
import type { ExtendedColumnFilter, RuleEditorProps } from "../types"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = withDefaults(
  defineProps<RuleEditorProps<TData> & { class?: HTMLAttributes["class"] }>(),
  {
    autoOptions: undefined,
    showCounts: undefined,
    dynamicCounts: undefined,
    limitToFilteredRows: undefined,
  },
)
const emit = defineEmits<{
  "update:filters": [filters: ExtendedColumnFilter<TData>[]]
}>()
const { table } = useDataTable<TData>()
</script>

<template>
  <TableInlineFilter
    v-bind="props"
    :table="table"
    @update:filters="emit('update:filters', $event)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </TableInlineFilter>
</template>
