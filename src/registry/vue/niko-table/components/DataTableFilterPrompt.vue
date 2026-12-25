<script setup lang="ts" generic="TData extends RowData">
/**
 * Lets users describe filters in their own words. Nest the pieces from
 * `filters/TableFilterPrompt*.vue`.
 *
 * @example
 * const models = [builtInModel(), webLlmModel()]
 *
 * <DataTableFilterPrompt :models="models">
 *   <TableFilterPromptInput />
 *   <TableFilterPromptSetup />
 *   <TableFilterPromptStatus />
 * </DataTableFilterPrompt>
 */
import type { HTMLAttributes } from "vue"
import type { RowData } from "@tanstack/vue-table"
import TableFilterPrompt from "../filters/TableFilterPrompt.vue"
import { useDataTable } from "../lib/use-data-table"
import type { TableFilterPromptProps } from "../lib/use-filter-prompt"
import type { ExtendedColumnFilter } from "../types"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = defineProps<
  TableFilterPromptProps<TData> & { class?: HTMLAttributes["class"] }
>()
const emit = defineEmits<{
  "update:filters": [filters: ExtendedColumnFilter<TData>[]]
}>()
const { table } = useDataTable<TData>()
</script>

<template>
  <TableFilterPrompt
    v-bind="props"
    :table="table"
    @update:filters="emit('update:filters', $event)"
  >
    <slot />
  </TableFilterPrompt>
</template>
