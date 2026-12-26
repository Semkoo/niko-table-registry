<script setup lang="ts" generic="TData extends RowData">
/** The value of a filter rule on a date column: a day, or two for a range. */
import { computed, type HTMLAttributes } from "vue"
import { CalendarIcon } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { FILTER_OPERATORS } from "../lib/constants"
import { dateText, toDate } from "../lib/date-filter"
import { useRuleEditor } from "../lib/use-rule-editor"
import type { ExtendedColumnFilter } from "../types"
import TableDateCalendar from "./TableDateCalendar.vue"

const props = defineProps<{
  rule: ExtendedColumnFilter<TData>
  /** The column's title. */
  title: string
  class?: HTMLAttributes["class"]
}>()
const { update } = useRuleEditor<TData>()

const isRange = computed(() => props.rule.operator === FILTER_OPERATORS.BETWEEN)
const dates = computed(() =>
  [props.rule.value]
    .flat()
    .slice(0, isRange.value ? 2 : 1)
    .map(toDate),
)

function pick(days: number[]) {
  const value = days.map(String)
  update(props.rule, { value: isRange.value ? value : (value[0] ?? "") })
}
</script>

<template>
  <Popover>
    <PopoverTrigger as-child>
      <Button
        type="button"
        :aria-label="`${title} date filter`"
        variant="outline"
        size="sm"
        :class="props.class"
      >
        <CalendarIcon />
        <span class="truncate">{{ dateText(dates) || "Pick a date" }}</span>
      </Button>
    </PopoverTrigger>
    <PopoverContent align="start" class="w-auto p-0">
      <TableDateCalendar
        :dates="dates"
        :range="isRange"
        :label="title"
        @select="pick"
      />
    </PopoverContent>
  </Popover>
</template>
