<script setup lang="ts" generic="TData extends RowData, TValue">
/** A column's title, cut off with an ellipsis when it does not fit. */
import type { HTMLAttributes } from "vue"
import type { RowData } from "@tanstack/vue-table"
import { cn } from "@/lib/utils"
import { columnTitle } from "../lib/column-title"
import type { DataTableColumn } from "../types"

const props = defineProps<{
  class?: HTMLAttributes["class"]
  column: DataTableColumn<TData, TValue>
  title?: string
}>()
</script>

<template>
  <div
    data-slot="column-title"
    :class="
      cn(
        'min-w-0 truncate py-0.5 text-sm font-semibold transition-colors',
        props.class,
      )
    "
  >
    <slot>{{ columnTitle(column, column.id, title) }}</slot>
  </div>
</template>
