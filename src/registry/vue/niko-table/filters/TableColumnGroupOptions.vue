<script setup lang="ts" generic="TData extends RowData, TValue">
/** The "Group by" choice for a column's menu. */
import { Group, Ungroup } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { useTableFeature } from "../lib/use-table-feature"
import type { DataTableColumn } from "../types"
import TableColumnOptionsLabel from "./TableColumnOptionsLabel.vue"

defineOptions({
  tableFeatures: { enableGrouping: true, enableExpanding: true },
})

withDefaults(
  defineProps<{
    column: DataTableColumn<TData, TValue>
    withSeparator?: boolean
  }>(),
  { withSeparator: true },
)

useTableFeature()
</script>

<template>
  <template v-if="column.getCanGroup()">
    <DropdownMenuSeparator v-if="withSeparator" />
    <DropdownMenuGroup>
      <TableColumnOptionsLabel>
        <span>Column Group</span>
        <template #help>
          Group rows by this column's values. Nested groups follow the order you
          group columns.
        </template>
      </TableColumnOptionsLabel>
      <DropdownMenuItem @click="column.toggleGrouping()">
        <component
          :is="column.getIsGrouped() ? Ungroup : Group"
          class="mr-2 size-4 text-muted-foreground/70"
        />
        {{ column.getIsGrouped() ? "Stop grouping by" : "Group by" }}
      </DropdownMenuItem>
    </DropdownMenuGroup>
  </template>
</template>
