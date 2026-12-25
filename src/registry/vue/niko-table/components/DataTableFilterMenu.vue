<script setup lang="ts" generic="TData extends RowData">
/**
 * A toolbar menu of filter rules, joined by "and" and "or".
 *
 * @example
 * <DataTableFilterMenu merge-strategy="augment" />
 */
import type { HTMLAttributes } from "vue"
import type { RowData } from "@tanstack/vue-table"
import TableFilterMenu from "../filters/TableFilterMenu.vue"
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
  <TableFilterMenu
    v-bind="props"
    :table="table"
    @update:filters="emit('update:filters', $event)"
  />
</template>
