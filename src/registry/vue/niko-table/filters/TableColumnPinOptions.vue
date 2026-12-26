<script setup lang="ts" generic="TData extends RowData, TValue">
/** The pin choices for a column's menu. */
import { Check, Pin, PinOff } from "@lucide/vue"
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

const sides = [
  { side: "start", label: "Pin to Left", tilt: "-rotate-45" },
  { side: "end", label: "Pin to Right", tilt: "rotate-45" },
] as const
</script>

<template>
  <template v-if="column.getCanPin()">
    <DropdownMenuSeparator v-if="withSeparator" />
    <DropdownMenuGroup>
      <TableColumnOptionsLabel>
        <span>Column Pin</span>
        <template #help>Pin column to left or right side</template>
      </TableColumnOptionsLabel>
      <DropdownMenuItem
        v-for="{ side, label, tilt } in sides"
        :key="side"
        :class="
          column.getIsPinned() === side && 'bg-accent text-accent-foreground'
        "
        @click="column.pin(side)"
      >
        <Pin :class="['mr-2 size-4 text-muted-foreground/70', tilt]" />
        <span class="flex-1">{{ label }}</span>
        <Check v-if="column.getIsPinned() === side" class="ml-2 size-4" />
      </DropdownMenuItem>
      <DropdownMenuItem v-if="column.getIsPinned()" @click="column.pin(false)">
        <PinOff class="mr-2 size-4 text-muted-foreground/70" />
        Unpin
      </DropdownMenuItem>
    </DropdownMenuGroup>
  </template>
</template>
