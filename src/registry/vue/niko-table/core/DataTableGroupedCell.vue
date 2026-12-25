<script setup lang="ts">
/** The value a group shares, in its own column, with a button to open it. */
import { ChevronDown, ChevronRight } from "@lucide/vue"
import { FlexRender, type RowData } from "@tanstack/vue-table"
import { Button } from "@/components/ui/button"
import type { DataTableCell } from "../types"

defineProps<{ cell: DataTableCell<RowData> }>()
</script>

<template>
  <div class="flex min-w-0 items-center gap-1">
    <Button
      v-if="cell.row.getCanExpand()"
      type="button"
      variant="ghost"
      size="icon"
      class="size-7 shrink-0 dark:text-muted-foreground"
      :aria-expanded="cell.row.getIsExpanded()"
      :aria-label="cell.row.getIsExpanded() ? 'Collapse group' : 'Expand group'"
      @click="cell.row.toggleExpanded()"
    >
      <ChevronDown v-if="cell.row.getIsExpanded()" class="size-4" />
      <ChevronRight v-else class="size-4" />
    </Button>
    <span class="truncate">
      <FlexRender
        :render="cell.column.columnDef.cell"
        :props="cell.getContext()"
      />
    </span>
    <span class="shrink-0 text-muted-foreground tabular-nums">
      ({{ cell.row.subRows.length }})
    </span>
  </div>
</template>
