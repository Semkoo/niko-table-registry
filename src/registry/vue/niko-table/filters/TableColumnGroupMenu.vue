<script setup lang="ts" generic="TData extends RowData, TValue">
/** A button that groups the rows by its column. Shows on hover, focus and while grouped. */
import type { HTMLAttributes } from "vue"
import { Group } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { useTableFeature } from "../lib/use-table-feature"
import type { DataTableColumn } from "../types"
import TableColumnGroupOptions from "./TableColumnGroupOptions.vue"

defineOptions({
  tableFeatures: { enableGrouping: true, enableExpanding: true },
})

const props = defineProps<{
  class?: HTMLAttributes["class"]
  column: DataTableColumn<TData, TValue>
}>()

useTableFeature()
</script>

<template>
  <DropdownMenu v-if="column.getCanGroup()">
    <DropdownMenuTrigger as-child>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        :class="
          cn(
            'size-7 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100',
            column.getIsGrouped()
              ? 'text-primary opacity-100'
              : 'opacity-0 dark:text-muted-foreground',
            props.class,
          )
        "
      >
        <Group class="size-4" />
        <span class="sr-only">Group column</span>
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-48">
      <TableColumnGroupOptions :column="column" :with-separator="false" />
    </DropdownMenuContent>
  </DropdownMenu>
</template>
