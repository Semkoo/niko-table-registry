<script setup lang="ts" generic="TData extends RowData">
/**
 * Turns grouping on, and gives each group a row of its own. Nest it in a body;
 * it draws nothing itself.
 *
 * Its slot draws the row's cells yourself. It gets the group, which a component
 * inside can also read with `useDataTableGroupRow()`. Without a slot: an open button, the value, how
 * many rows, and each column's `aggregatedCell`.
 *
 * @example
 * <DataTableBody>
 *   <DataTableGroupedRows v-slot="{ groupLabel, count }">
 *     <TableCell colspan="4">{{ groupLabel }}: {{ count }}</TableCell>
 *   </DataTableGroupedRows>
 * </DataTableBody>
 */
import type { RowData } from "@tanstack/vue-table"
import { useTableFeature } from "../lib/use-table-feature"
import type { DataTableGroupRow } from "../lib/grouped-rows"
import type { DataTableRow } from "../types"

defineOptions({
  tableFeatures: { enableGrouping: true, enableExpanding: true },
})
defineProps<{
  /** `false` gives that group the built-in row. */
  enabledFor?(row: DataTableRow<TData>): boolean
}>()
defineSlots<{ default?: (group: DataTableGroupRow) => unknown }>()
useTableFeature()
</script>

<template>
  <!-- Not an empty template: the server and the browser disagree on one. -->
  <template v-if="false" />
</template>
