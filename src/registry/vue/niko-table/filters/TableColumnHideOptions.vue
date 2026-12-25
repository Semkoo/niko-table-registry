<script setup lang="ts" generic="TData extends RowData, TValue">
/** The "Hide Column" choice for a column's menu. */
import { EyeOff } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import type { DataTableColumn } from "../types"
import TableColumnOptionsLabel from "./TableColumnOptionsLabel.vue"

withDefaults(
  defineProps<{
    column: DataTableColumn<TData, TValue>
    withSeparator?: boolean
  }>(),
  { withSeparator: true },
)
</script>

<template>
  <template v-if="column.getCanHide()">
    <DropdownMenuSeparator v-if="withSeparator" />
    <DropdownMenuGroup>
      <TableColumnOptionsLabel>
        <span>Column Hide</span>
        <template #help>Hide this column from view</template>
      </TableColumnOptionsLabel>
      <DropdownMenuItem @click="column.toggleVisibility(false)">
        <EyeOff class="mr-2 size-4 text-muted-foreground/70" />
        Hide Column
      </DropdownMenuItem>
    </DropdownMenuGroup>
  </template>
</template>
