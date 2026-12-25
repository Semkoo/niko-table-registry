<script setup lang="ts">
/**
 * One row, for every kind of body. It gets its state as plain props, so a
 * change redraws only the rows whose own state changed. Attributes go on the
 * `<tr>`, and `$el` is that `<tr>`, so a body can measure or move it.
 */
import { computed } from "vue"
import { TableCell, TableRow } from "@/components/ui/table"
import type { RowData } from "@tanstack/vue-table"
import { bodyCellAttrs } from "../lib/body-cell"
import { useDataTable } from "../lib/use-data-table"
import type { DataTableRow } from "../types"
import { DataTableCell } from "./data-table-cell"

const props = defineProps<{
  row: DataTableRow<RowData>
  /** Place among the rows shown, after sorting and filtering. */
  displayIndex: number
  data: readonly RowData[]
  isSelected: boolean
  isExpanded: boolean
  isClickable: boolean
  cellClass?(row: RowData, columnId: string): string | undefined
}>()

const { layout, flashing } = useDataTable()
const flashingCells = computed(() => flashing.get(props.row.id))
</script>

<template>
  <TableRow
    :data-row-index="displayIndex"
    :data-row-id="row.id"
    :data-row-type="(row.original as { rowType?: string }).rowType"
    :data-parity="displayIndex % 2 === 0 ? 'even' : 'odd'"
    :data-expanded="isExpanded ? 'true' : undefined"
    :data-state="isSelected ? 'selected' : undefined"
    :class="[
      'group data-[context-menu-open]:bg-muted/50',
      isClickable ? 'cursor-pointer' : '',
    ]"
  >
    <TableCell
      v-for="cell in row.getVisibleCells()"
      :key="cell.id"
      v-bind="bodyCellAttrs(cell, layout, flashingCells)"
      :class="cellClass?.(row.original, cell.column.id)"
    >
      <DataTableCell :cell="cell" :data="data" />
    </TableCell>
  </TableRow>
</template>

<style>
@keyframes niko-row-flash {
  from {
    background-color: color-mix(in oklab, var(--primary) 24%, transparent);
  }
  to {
    background-color: transparent;
  }
}
</style>
