<script setup lang="ts">
/**
 * The search box. Works on its own; `v-model` keeps a ref of yours equal to
 * the search.
 *
 * @example
 * <DataTableSearchFilter v-model="search" placeholder="Search products..." />
 */
import type { HTMLAttributes } from "vue"
import TableSearchFilter from "../filters/TableSearchFilter.vue"
import { useDataTable } from "../lib/use-data-table"
import type { TableSearchFilterProps } from "../types"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = withDefaults(
  defineProps<TableSearchFilterProps & { class?: HTMLAttributes["class"] }>(),
  {
    modelValue: undefined,
    placeholder: undefined,
    showClearButton: true,
    debounceMs: undefined,
    isSearching: undefined,
  },
)
const emit = defineEmits<{ "update:modelValue": [text: string] }>()
const { table } = useDataTable()
</script>

<template>
  <TableSearchFilter
    v-bind="props"
    :table="table"
    @update:model-value="emit('update:modelValue', $event)"
  />
</template>
