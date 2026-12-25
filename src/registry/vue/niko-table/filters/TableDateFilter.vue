<script setup lang="ts" generic="TData extends RowData, TValue">
/**
 * A button that opens a calendar to filter a column of dates. Put your own
 * button in the `trigger` slot to replace the default one.
 */
import { computed } from "vue"
import { CalendarIcon, Check } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { columnTitle } from "../lib/column-title"
import { dateText, toDate } from "../lib/date-filter"
import { isDateChoice, rangeFilterValue } from "../lib/filter-functions"
import { useTableFeature } from "../lib/use-table-feature"
import type { DataTableColumn, DateFilterProps, Option } from "../types"
import TableDateCalendar from "./TableDateCalendar.vue"
import TableFilterButton from "./TableFilterButton.vue"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = defineProps<
  DateFilterProps & {
    column: DataTableColumn<TData, TValue>
    /**
     * Extra choices beside the calendar, for rows a day cannot find, such as
     * `{ label: "To be announced", value: "tba" }`. A choice finds rows whose
     * cell is that text; `"empty"` finds rows with no date. The filter value
     * is the dates and then the choices: `[from, to, "tba"]`. A value must not
     * read as a date.
     */
    options?: Option[]
  }
>()

useTableFeature()

const title = computed(() =>
  columnTitle(props.column, props.column.id, props.title),
)
const values = computed(() => {
  const value = rangeFilterValue(props.column.getFilterValue())
  return Array.isArray(value) ? value : value == null ? [] : [value]
})
const choices = computed(() => values.value.filter(isDateChoice))
const stored = computed(() => values.value.filter(day => !isDateChoice(day)))
const dates = computed(() =>
  stored.value.slice(0, props.multiple ? 2 : 1).map(toDate),
)
const text = computed(() =>
  [
    dateText(dates.value),
    ...(props.options ?? [])
      .filter(({ value }) => choices.value.includes(value))
      .map(({ label }) => label),
  ]
    .filter(Boolean)
    .join(", "),
)

const setFilter = (next: unknown[]) =>
  props.column.setFilterValue(next.length > 0 ? next : undefined)

function pickDates(days: number[]) {
  // With `multiple`, dates and choices add up. Else one thing is on.
  if (props.multiple) setFilter([...days, ...choices.value])
  else props.column.setFilterValue(days[0])
}

function toggleChoice(value: string) {
  const isOn = choices.value.includes(value)
  const others = props.multiple
    ? [...stored.value, ...choices.value.filter(choice => choice !== value)]
    : []
  setFilter(isOn ? others : [...others, value])
}
</script>

<template>
  <Popover>
    <PopoverTrigger as-child>
      <slot name="trigger">
        <TableFilterButton
          :title="title"
          :is-active="!!text"
          @clear="column.setFilterValue(undefined)"
        >
          <template #icon><CalendarIcon class="size-4" /></template>
          <template v-if="text">
            <Separator orientation="vertical" class="mx-0.5 h-4" />
            <span class="truncate">{{ text }}</span>
          </template>
        </TableFilterButton>
      </slot>
    </PopoverTrigger>
    <PopoverContent align="start" class="w-auto gap-0 p-0 sm:flex-row">
      <div
        v-if="options?.length"
        role="group"
        :aria-label="`${title} choices`"
        class="flex flex-col gap-1 border-b p-2 sm:border-r sm:border-b-0"
      >
        <Button
          v-for="option in options"
          :key="option.value"
          type="button"
          variant="ghost"
          size="sm"
          :aria-pressed="choices.includes(option.value)"
          class="justify-start font-normal"
          @click="toggleChoice(option.value)"
        >
          <Check
            :class="!choices.includes(option.value) && 'invisible'"
            class="size-4"
          />
          {{ option.label }}
        </Button>
      </div>
      <TableDateCalendar
        :dates="dates"
        :range="multiple"
        :label="title"
        @select="pickDates"
      />
    </PopoverContent>
  </Popover>
</template>
