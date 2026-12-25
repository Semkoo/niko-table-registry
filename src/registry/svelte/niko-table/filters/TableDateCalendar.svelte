<script lang="ts">
  /**
   * The calendar of the date filters. It talks in timestamps: local midnight of
   * each picked day, as the table's filters compare whole local days.
   */
  import { CalendarDate, type DateValue } from "@internationalized/date"
  import { Calendar } from "#lib/components/ui/calendar/index.js"
  import { RangeCalendar } from "#lib/components/ui/range-calendar/index.js"
  import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
  } from "#lib/components/ui/select/index.js"
  import { focusTrigger } from "../lib/focus-trigger.js"

  let {
    dates,
    range = false,
    label,
    onSelect,
  }: {
    /** The picked day, or the first and the last. */
    dates: (Date | undefined)[]
    /** Pick a first and a last day. */
    range?: boolean
    label?: string
    /** `[day]`, `[first, last]`, or `[]` when nothing is picked any more. */
    onSelect: (timestamps: number[]) => void
  } = $props()

  const toCalendarDate = (date: Date) =>
    new CalendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate())
  const toTimestamp = ({ year, month, day }: DateValue) =>
    new Date(year, month - 1, day).getTime()

  const today = toCalendarDate(new Date())
  const days = $derived(dates.map(date => date && toCalendarDate(date)))
  /** The month on screen. */
  // svelte-ignore state_referenced_locally
  let shown = $state.raw<DateValue>(days[0] ?? today)

  // The first of two picks filters by that one day. The calendar must not take
  // that as a finished range, or the second pick would start a new one.
  let pending = $state.raw<DateValue>()
  const isPending = $derived.by(() => {
    const first = pending
    return !!first && days.every(day => day?.compare(first) === 0)
  })
  const picked = $derived({
    start: days[0],
    end: isPending ? undefined : (days[1] ?? days[0]),
  })

  function pickRange({ start, end }: { start?: DateValue; end?: DateValue }) {
    pending = start && !end ? start : undefined
    onSelect(start ? [start, end ?? start].map(toTimestamp) : [])
  }

  // Bits UI also sets `undefined` by itself, when there is no day.
  function pickDay(day: DateValue | undefined) {
    if (day || days[0]) onSelect(day ? [toTimestamp(day)] : [])
  }

  const months = Array.from({ length: 12 }, (_, month) => ({
    value: String(month + 1),
    label: new Date(2026, month).toLocaleDateString("en-US", {
      month: "short",
    }),
  }))
  const years = $derived.by(() => {
    const all = Array.from({ length: 111 }, (_, i) => today.year + 10 - i)
    return (all.includes(shown.year) ? all : [shown.year, ...all]).map(String)
  })
</script>

{#snippet picker(
  name: "month" | "year",
  title: string,
  text: string | undefined,
  options: { value: string; label: string }[],
)}
  <Select
    type="single"
    bind:value={
      () => String(shown[name]),
      value => (shown = shown.set({ [name]: Number(value) }))
    }
  >
    <SelectTrigger
      aria-label={title}
      size="sm"
      class="border-0 px-2 shadow-none"
      onmousedown={focusTrigger}
    >
      {text}
    </SelectTrigger>
    <SelectContent aria-label={title}>
      {#each options as option (option.value)}
        <SelectItem {...option} />
      {/each}
    </SelectContent>
  </Select>
{/snippet}

<div class="relative" role="group" aria-label={label}>
  <!-- In place of the calendar's title, between its two arrows. -->
  <div
    class="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center gap-1 *:pointer-events-auto"
  >
    {@render picker("month", "Month", months[shown.month - 1]?.label, months)}
    {@render picker(
      "year",
      "Year",
      String(shown.year),
      years.map(year => ({ value: year, label: year })),
    )}
  </div>
  {#if range}
    <RangeCalendar
      bind:placeholder={shown}
      bind:value={() => picked, pickRange}
      calendarLabel={label}
      class="[&_header]:invisible"
    />
  {:else}
    <Calendar
      type="single"
      bind:placeholder={shown}
      bind:value={() => days[0], pickDay}
      calendarLabel={label}
      class="[&_header]:invisible"
    />
  {/if}
</div>
