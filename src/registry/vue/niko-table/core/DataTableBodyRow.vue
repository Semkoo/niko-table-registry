<script setup lang="ts">
/**
 * One row. It gets its state as plain props, so a selection change redraws
 * only the rows whose own state changed.
 */
import { TableCell, TableRow } from "@/components/ui/table"
import type { RowData } from "@tanstack/vue-table"
import type { DataTableRow } from "../types"
import { DataTableCell } from "./data-table-cell"

defineProps<{
  row: DataTableRow<RowData>
  /** Place among the rows shown, after sorting and filtering. */
  displayIndex: number
  data: readonly RowData[]
  isSelected: boolean
  isExpanded: boolean
  isClickable: boolean
}>()
</script>

<template>
  <TableRow
    :data-row-index="displayIndex"
    :data-row-id="row.id"
    :data-row-type="(row.original as { rowType?: string }).rowType"
    :data-parity="displayIndex % 2 === 0 ? 'even' : 'odd'"
    :data-expanded="isExpanded ? 'true' : undefined"
    :data-state="isSelected ? 'selected' : undefined"
    :class="isClickable ? 'group cursor-pointer' : 'group'"
  >
    <TableCell
      v-for="cell in row.getVisibleCells()"
      :key="cell.id"
      :data-col-id="cell.column.id"
      :style="
        cell.column.columnDef.size
          ? { width: `${cell.column.columnDef.size}px` }
          : undefined
      "
      class="truncate"
    >
      <DataTableCell :cell="cell" :data="data" />
    </TableCell>
  </TableRow>
</template>
