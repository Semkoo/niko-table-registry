<script setup lang="ts">
/**
 * The button a row is dragged by, for a cell of a table in a
 * `DataTableRowDndProvider`.
 *
 * @example
 * <template #drag-cell><DataTableRowDragHandle /></template>
 */
import { inject, type HTMLAttributes } from "vue"
import { GripVertical } from "@lucide/vue"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { dndHandleKey } from "../lib/dnd-list"

const props = defineProps<{ class?: HTMLAttributes["class"] }>()

const setHandle = inject(dndHandleKey, undefined)
if (!setHandle) {
  throw new Error(
    "DataTableRowDragHandle must be used in a cell, with DataTableRowDndProvider around the table",
  )
}
</script>

<template>
  <!-- `touch-none`: a finger on the handle drags the row, not the page. -->
  <Button
    :ref="setHandle"
    type="button"
    aria-label="Drag to reorder"
    variant="ghost"
    size="icon"
    :class="
      cn('size-8 cursor-grab touch-none active:cursor-grabbing', props.class)
    "
  >
    <slot><GripVertical class="size-4 text-muted-foreground" /></slot>
  </Button>
</template>
