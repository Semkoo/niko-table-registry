<script setup lang="ts">
/**
 * One row, for every kind of body. It gets its state as plain props, so a
 * change redraws only the rows whose own state changed. Attributes go on the
 * `<tr>`, and `$el` is that `<tr>`, so a body can measure or move it.
 */
import { computed } from "vue"
import { TableCell, TableRow } from "@/components/ui/table"
import { bodyCellAttrs } from "../lib/body-cell"
import type { BodyRowProps } from "../lib/drag"
import { useDataTable } from "../lib/use-data-table"
import { DataTableCell } from "./data-table-cell"

const props = defineProps<BodyRowProps>()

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
