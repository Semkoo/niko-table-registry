<script setup lang="ts">
/**
 * What the root's `#expanded` slot draws under an open row. Nothing without the
 * slot: the rows of a tree open too.
 */
import type { RowData } from "@tanstack/vue-table"
import { TableCell, TableRow } from "@/components/ui/table"
import { useDataTable } from "../lib/use-data-table"
import type { DataTableRow } from "../types"

const props = defineProps<{ row: DataTableRow<RowData> }>()

const { table, slots } = useDataTable<RowData>()

const Content = () => {
  // New data redraws it, also when this row is the same object.
  void table.options.data
  return slots.expanded?.({ row: props.row })
}
</script>

<template>
  <TableRow v-if="slots.expanded" data-slot="datatable-expanded-row">
    <TableCell :colspan="table.getVisibleLeafColumns().length" class="p-0">
      <Content />
    </TableCell>
  </TableRow>
</template>
