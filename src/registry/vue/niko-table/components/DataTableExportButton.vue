<script setup lang="ts">
/**
 * Downloads the table as a CSV file: every filtered row on every page, in sort
 * order, with the visible columns as on screen.
 *
 * @example
 * <DataTableExportButton filename="users" only-selected>
 *   Export Selected
 * </DataTableExportButton>
 */
import type { HTMLAttributes } from "vue"
import TableExportButton from "../filters/TableExportButton.vue"
import type { TableExportButtonProps } from "../lib/export-csv"
import { useDataTable } from "../lib/use-data-table"

const props = withDefaults(
  defineProps<TableExportButtonProps & { class?: HTMLAttributes["class"] }>(),
  {
    filename: undefined,
    excludeColumns: undefined,
    variant: undefined,
    size: undefined,
    showIcon: true,
  },
)
const { table } = useDataTable()
</script>

<template>
  <TableExportButton v-bind="props" :table="table">
    <template v-if="$slots.default" #default><slot /></template>
  </TableExportButton>
</template>
