<script setup lang="ts" generic="TData extends RowData, TValue">
/** A button that pins its column to a side. Shows on hover, focus and while pinned. */
import type { HTMLAttributes } from "vue"
import { Pin } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import type { DataTableColumn } from "../types"
import TableColumnPinOptions from "./TableColumnPinOptions.vue"

const props = defineProps<{
  class?: HTMLAttributes["class"]
  column: DataTableColumn<TData, TValue>
}>()
</script>

<template>
  <DropdownMenu v-if="column.getCanPin()">
    <DropdownMenuTrigger as-child>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        :class="
          cn(
            'size-7 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100',
            column.getIsPinned()
              ? 'text-primary opacity-100'
              : 'opacity-0 dark:text-muted-foreground',
            props.class,
          )
        "
      >
        <Pin class="size-4" />
        <span class="sr-only">Pin column</span>
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-48">
      <TableColumnPinOptions :column="column" :with-separator="false" />
    </DropdownMenuContent>
  </DropdownMenu>
</template>
