<script setup lang="ts">
/** The built-in cells of a group's row. A row of your own can use them too. */
import { ChevronRight } from "@lucide/vue"
import { FlexRender } from "@tanstack/vue-table"
import { Button } from "@/components/ui/button"
import { TableCell } from "@/components/ui/table"
import { useDataTableGroupRow } from "../lib/grouped-rows"
import { useDataTable } from "../lib/use-data-table"

const { layout } = useDataTable()
const group = useDataTableGroupRow()
</script>

<template>
  <TableCell
    v-for="cell in group.row.getVisibleCells()"
    :key="cell.id"
    :data-col-id="cell.column.id"
    :style="layout.columns.get(cell.column.id)?.cellStyle"
    :class="[
      'truncate',
      // Not see-through: other cells scroll under it.
      layout.columns.get(cell.column.id)?.isPinned ? 'bg-muted' : '',
    ]"
  >
    <div v-if="cell.getIsGrouped()" class="flex min-w-0 items-center gap-2">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        :aria-expanded="group.isExpanded"
        :aria-label="`${group.isExpanded ? 'Collapse' : 'Expand'} the ${group.groupLabel} group`"
        @click.stop="group.toggle()"
      >
        <ChevronRight
          :class="[
            'size-3.5 transition-transform',
            group.isExpanded ? 'rotate-90' : '',
          ]"
        />
      </Button>
      <span class="truncate font-medium" :title="group.groupLabel || undefined">
        <FlexRender
          :render="cell.column.columnDef.cell"
          :props="cell.getContext()"
        />
      </span>
      <span class="shrink-0 text-xs text-muted-foreground"
        >· {{ group.count }} {{ group.count === 1 ? "row" : "rows" }}</span
      >
    </div>
    <FlexRender
      v-else-if="cell.getIsAggregated()"
      :render="
        cell.column.columnDef.aggregatedCell ?? cell.column.columnDef.cell
      "
      :props="cell.getContext()"
    />
  </TableCell>
</template>
