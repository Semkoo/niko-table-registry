<script setup lang="ts" generic="TData extends RowData, TValue">
/** A button that hides its column. Shows on hover and focus. */
import type { HTMLAttributes } from "vue"
import { EyeOff } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import type { DataTableColumn } from "../types"
import TableColumnHideOptions from "./TableColumnHideOptions.vue"

const props = defineProps<{
  class?: HTMLAttributes["class"]
  column: DataTableColumn<TData, TValue>
}>()
</script>

<template>
  <DropdownMenu v-if="column.getCanHide()">
    <DropdownMenuTrigger as-child>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        :class="
          cn(
            'size-7 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 dark:text-muted-foreground',
            props.class,
          )
        "
      >
        <EyeOff class="size-4" />
        <span class="sr-only">Hide column</span>
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-48">
      <TableColumnHideOptions :column="column" :with-separator="false" />
    </DropdownMenuContent>
  </DropdownMenu>
</template>
