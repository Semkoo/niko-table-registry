<script setup lang="ts">
/**
 * The button in `GridCellDisplay`. A plain one: a fast scroll draws hundreds of
 * them, and the cell's style replaces nearly all that shadcn-vue's adds.
 */
import { computed } from "vue"
import { cn } from "@/lib/utils"
import { useGridCell } from "../lib/use-grid-cell"
import { cellTriggerClass } from "./cell-styles"

const props = defineProps<{ align?: "left" | "right" }>()

const { cell, isFocused, isSelected } = useGridCell()
const classes = computed(() =>
  cn(
    cellTriggerClass({
      status: cell.value.status,
      isFocused: isFocused.value,
      isSelected: isSelected.value,
      isEmpty: cell.value.status === "empty",
    }),
    "block leading-9 select-none",
    props.align === "right" && "text-right",
  ),
)
</script>

<template>
  <button
    type="button"
    tabindex="-1"
    :aria-invalid="cell.status === 'invalid'"
    :class="classes"
  >
    <slot />
  </button>
</template>
