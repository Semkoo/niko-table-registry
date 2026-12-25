<script setup lang="ts">
/** A date cell with a calendar. It saves `YYYY-MM-DD`. */
import type { DateValue } from "@internationalized/date"
import { useGridCell } from "../lib/use-grid-cell"
import GridCellDisplay from "./GridCellDisplay.vue"
import GridDateEditor from "./GridDateEditor.vue"

defineProps<{
  placeholder?: string
  /**
   * Days one cannot pick, such as the ones outside a season. Only the calendar
   * asks: check pasted dates in `resolveCell`.
   */
  isDateDisabled?: (date: DateValue) => boolean
}>()

const { cell, isEditing } = useGridCell()
</script>

<template>
  <GridDateEditor
    v-if="isEditing"
    :placeholder="placeholder"
    :is-date-disabled="isDateDisabled"
  />
  <GridCellDisplay v-else>{{ cell.raw || placeholder }}</GridCellDisplay>
</template>
