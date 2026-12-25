<script setup lang="ts" generic="TData extends RowData">
/**
 * Lets users describe filters in their own words. A model turns the words into
 * the same filters the filter menu makes, on top of the ones already on. Nest
 * the pieces you want: they read their state from here.
 *
 * @example
 * <TableFilterPrompt :table="table" :models="models">
 *   <TableFilterPromptInput />
 *   <TableFilterPromptSetup />
 *   <TableFilterPromptStatus />
 * </TableFilterPrompt>
 */
import { provide, type HTMLAttributes } from "vue"
import type { RowData } from "@tanstack/vue-table"
import { cn } from "@/lib/utils"
import {
  filterPromptKey,
  useFilterPrompt,
  type TableFilterPromptProps,
} from "../lib/use-filter-prompt"
import { useTableFeature } from "../lib/use-table-feature"
import type { DataTableInstance, ExtendedColumnFilter } from "../types"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = defineProps<
  TableFilterPromptProps<TData> & {
    class?: HTMLAttributes["class"]
    table: DataTableInstance<TData>
  }
>()
const emit = defineEmits<{
  "update:filters": [filters: ExtendedColumnFilter<TData>[]]
}>()

useTableFeature()
provide(
  filterPromptKey,
  useFilterPrompt(
    () => props.table,
    () => props.models,
    () => props.filters,
    filters => emit("update:filters", filters),
  ),
)
</script>

<template>
  <div :class="cn('flex w-full flex-col gap-2', props.class)">
    <slot />
  </div>
</template>
