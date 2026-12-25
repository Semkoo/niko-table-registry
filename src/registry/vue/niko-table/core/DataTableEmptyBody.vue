<script setup lang="ts">
/**
 * The row shown when there are no rows. Compose it from the
 * `DataTableEmpty*` pieces.
 *
 * @example
 * <DataTableEmptyBody>
 *   <DataTableEmptyIcon><PackageOpen class="size-12" /></DataTableEmptyIcon>
 *   <DataTableEmptyMessage>
 *     <DataTableEmptyTitle>No products found</DataTableEmptyTitle>
 *   </DataTableEmptyMessage>
 *   <DataTableEmptyFilteredMessage>No matches found</DataTableEmptyFilteredMessage>
 * </DataTableEmptyBody>
 */
import { computed, type HTMLAttributes } from "vue"
import { TableCell, TableRow } from "@/components/ui/table"
import DataTableEmptyState from "../components/DataTableEmptyState.vue"
import { useDataTable } from "../composables/use-data-table"
import { isGlobalFilterActive } from "../lib/filter-functions"

const props = defineProps<{
  class?: HTMLAttributes["class"]
  colSpan?: number
}>()

const { table, columns, isLoading } = useDataTable()

const isEmpty = computed(
  () => !isLoading.value && table.getRowModel().rows.length === 0,
)
const isFiltered = computed(
  () =>
    isGlobalFilterActive(table.atoms.globalFilter?.get()) ||
    (table.atoms.columnFilters?.get().length ?? 0) > 0,
)
const span = computed(
  () =>
    props.colSpan ??
    (table.getVisibleLeafColumns().length || columns.value.length),
)
</script>

<template>
  <TableRow v-if="isEmpty">
    <TableCell :colspan="span" :class="props.class">
      <DataTableEmptyState :is-filtered="isFiltered">
        <slot />
      </DataTableEmptyState>
    </TableCell>
  </TableRow>
</template>
