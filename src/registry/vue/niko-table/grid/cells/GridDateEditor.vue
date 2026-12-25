<script setup lang="ts">
/** The open calendar of `GridDateCell`. */
import { parseDate, type DateValue } from "@internationalized/date"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useGridCell } from "../lib/use-grid-cell"
import { cellTriggerClass } from "./cell-styles"

defineProps<{
  placeholder?: string
  isDateDisabled?: (date: DateValue) => boolean
}>()

const { cell, isSelected, required, stopEditing, commit } = useGridCell()

/** Nothing for a text that is no date, such as `2026-02-31`. */
function dateOf(raw: string) {
  try {
    return parseDate(raw.trim())
  } catch {
    return undefined
  }
}
const picked = dateOf(cell.value.raw)

function pick(date: DateValue | undefined) {
  const raw = date?.toString()
  // The same day again is no edit, and no undo step.
  if (raw && raw !== cell.value.raw)
    commit({ raw, value: raw, status: "valid" })
  stopEditing()
}
</script>

<template>
  <Popover default-open @update:open="open => open || stopEditing()">
    <PopoverTrigger as-child>
      <Button
        type="button"
        variant="ghost"
        :aria-invalid="cell.status === 'invalid'"
        :class="
          cellTriggerClass({
            status: cell.status,
            isFocused: true,
            isSelected,
            isEmpty: cell.status === 'empty',
          })
        "
      >
        <span class="flex-1 truncate">{{ cell.raw || placeholder }}</span>
        <span v-if="required" class="sr-only">Required</span>
      </Button>
    </PopoverTrigger>
    <PopoverContent data-grid-cell-editor align="start" class="w-auto p-0">
      <Calendar
        :model-value="picked"
        :default-placeholder="picked"
        :is-date-disabled="isDateDisabled"
        initial-focus
        @update:model-value="pick"
      />
    </PopoverContent>
  </Popover>
</template>
