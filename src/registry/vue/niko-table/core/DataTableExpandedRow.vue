<script setup lang="ts">
/**
 * What `meta.expandedContent` draws under an open row. Nothing if no column has
 * one: the rows of a tree open too.
 */
import { computed } from "vue"
import type { RowData } from "@tanstack/vue-table"
import { TableCell, TableRow } from "@/components/ui/table"
import { useDataTable } from "../lib/use-data-table"
import type { DataTableRow } from "../types"

const props = defineProps<{ row: DataTableRow<RowData> }>()

const { table } = useDataTable<RowData>()
const column = computed(() =>
  table.getAllLeafColumns().find(({ columnDef }) => {
    return columnDef.meta?.expandedContent
  }),
)

const Content = () => {
  // New data redraws it, also when this row is the same object.
  void table.options.data
  return column.value?.columnDef.meta?.expandedContent?.(props.row.original)
}
</script>

<template>
  <TableRow v-if="column" data-slot="datatable-expanded-row">
    <TableCell :colspan="table.getVisibleLeafColumns().length" class="p-0">
      <Content />
    </TableCell>
  </TableRow>
</template>
