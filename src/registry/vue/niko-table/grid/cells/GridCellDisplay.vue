<script setup lang="ts">
/**
 * What a cell looks like while nobody edits it. Every kind of cell draws this,
 * and its editor only while `isEditing`: a table shows hundreds of cells and
 * edits one. A wrong cell says why in a tooltip.
 */
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useGridCell } from "../lib/use-grid-cell"
import GridCellButton from "./GridCellButton.vue"

defineProps<{
  /** `right` for numbers. */
  align?: "left" | "right"
}>()

const { cell } = useGridCell()
</script>

<template>
  <Tooltip v-if="cell.status === 'invalid' && cell.error">
    <TooltipTrigger as-child>
      <GridCellButton :align="align"><slot /></GridCellButton>
    </TooltipTrigger>
    <TooltipContent>{{ cell.error }}</TooltipContent>
  </Tooltip>
  <GridCellButton v-else :align="align"><slot /></GridCellButton>
</template>
