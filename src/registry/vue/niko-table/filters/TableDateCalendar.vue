<script setup lang="ts">
/**
 * The calendar of the date filters. It talks in timestamps: local midnight of
 * each picked day, as the table's filters compare whole local days.
 */
import { computed, shallowRef } from "vue"
import { CalendarDate, type DateValue } from "@internationalized/date"
import { Calendar } from "@/components/ui/calendar"
import { RangeCalendar } from "@/components/ui/range-calendar"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const props = defineProps<{
  /** The picked day, or the first and the last. */
  dates: (Date | undefined)[]
  /** Pick a first and a last day. */
  range?: boolean
  label?: string
}>()
const emit = defineEmits<{
  /** `[day]`, `[first, last]`, or `[]` when nothing is picked any more. */
  select: [timestamps: number[]]
}>()

const toCalendarDate = (date: Date) =>
  new CalendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate())
const toTimestamp = ({ year, month, day }: DateValue) =>
  new Date(year, month - 1, day).getTime()

const today = toCalendarDate(new Date())
const days = computed(() =>
  props.dates.map(date => (date ? toCalendarDate(date) : undefined)),
)
/** The month on screen. */
const shown = shallowRef<DateValue>(days.value[0] ?? today)

// The first of two picks filters by that one day. The calendar must not take
// that as a finished range, or the second pick would start a new one.
const pending = shallowRef<DateValue>()
const isPending = computed(() => {
  const first = pending.value
  return !!first && days.value.every(day => day?.compare(first) === 0)
})
const rangeValue = computed(() => ({
  start: days.value[0],
  end: isPending.value ? undefined : (days.value[1] ?? days.value[0]),
}))

function pickRange({ start, end }: { start?: DateValue; end?: DateValue }) {
  pending.value = start && !end ? start : undefined
  emit("select", start ? [start, end ?? start].map(toTimestamp) : [])
}
function pickDay(day: DateValue | undefined) {
  emit("select", day ? [toTimestamp(day)] : [])
}

const months = Array.from({ length: 12 }, (_, month) => ({
  value: month + 1,
  label: new Date(2026, month).toLocaleDateString("en-US", { month: "short" }),
}))
const years = computed(() => {
  const all = Array.from({ length: 111 }, (_, i) => today.year + 10 - i)
  const { year } = shown.value
  return all.includes(year) ? all : [year, ...all]
})
</script>

<template>
  <div class="relative" role="group" :aria-label="label">
    <!-- In place of the calendar's title, between its two arrows. -->
    <div
      class="pointer-events-none absolute inset-x-0 top-2.5 z-10 flex justify-center gap-1 *:pointer-events-auto"
    >
      <Select
        :model-value="shown.month"
        @update:model-value="shown = shown.set({ month: Number($event) })"
      >
        <SelectTrigger
          aria-label="Month"
          size="sm"
          class="border-0 px-2 shadow-none"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent aria-label="Month">
          <SelectItem
            v-for="month in months"
            :key="month.value"
            :value="month.value"
          >
            {{ month.label }}
          </SelectItem>
        </SelectContent>
      </Select>
      <Select
        :model-value="shown.year"
        @update:model-value="shown = shown.set({ year: Number($event) })"
      >
        <SelectTrigger
          aria-label="Year"
          size="sm"
          class="border-0 px-2 shadow-none"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent aria-label="Year">
          <SelectItem v-for="year in years" :key="year" :value="year">
            {{ year }}
          </SelectItem>
        </SelectContent>
      </Select>
    </div>
    <RangeCalendar
      v-if="range"
      v-model:placeholder="shown"
      :model-value="rangeValue"
      :calendar-label="label"
      class="[&_[data-slot=range-calendar-heading]]:invisible"
      @update:model-value="pickRange"
    />
    <Calendar
      v-else
      v-model:placeholder="shown"
      :model-value="days[0]"
      :calendar-label="label"
      class="[&_[data-slot=calendar-heading]]:invisible"
      @update:model-value="pickDay"
    />
  </div>
</template>
