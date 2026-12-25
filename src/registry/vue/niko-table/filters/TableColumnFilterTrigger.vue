<script setup lang="ts" generic="TData extends RowData, TValue">
/** The button of a column's filter: a funnel, unless you fill the slot. */
import type { HTMLAttributes } from "vue"
import { Filter, FilterX } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { DataTableColumn } from "../types"

const props = defineProps<{
  class?: HTMLAttributes["class"]
  column: DataTableColumn<TData, TValue>
}>()
</script>

<template>
  <Button
    type="button"
    variant="ghost"
    size="icon"
    :class="
      cn(
        'size-7 transition-opacity dark:text-muted-foreground',
        column.getIsFiltered() && 'text-primary',
        props.class,
      )
    "
  >
    <slot>
      <component
        :is="column.getIsFiltered() ? FilterX : Filter"
        class="size-3.5"
      />
      <span class="sr-only">Filter column</span>
    </slot>
  </Button>
</template>
