<script lang="ts" generics="TData extends RowData, TValue">
  /**
   * A button that opens a calendar to filter a column of dates. Put your own
   * button in the `trigger` snippet to replace the default one.
   */
  import CalendarIcon from "@lucide/svelte/icons/calendar"
  import Check from "@lucide/svelte/icons/check"
  import type { RowData } from "@tanstack/svelte-table"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    Popover,
    PopoverContent,
    PopoverTrigger,
  } from "#lib/components/ui/popover/index.js"
  import { Separator } from "#lib/components/ui/separator/index.js"
  import { cn } from "#lib/utils.js"
  import { columnTitle } from "../lib/column-title.js"
  import { dateText, toDate } from "../lib/date-filter.js"
  import { isDateChoice, rangeFilterValue } from "../lib/filter-functions.js"
  import { focusTrigger } from "../lib/focus-trigger.js"
  import { uniqueBy } from "../lib/unique.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type {
    DataTableColumn,
    DateFilterProps,
    Option,
    TriggerSnippet,
  } from "../types.js"
  import TableDateCalendar from "./table-date-calendar.svelte"
  import TableFilterButton from "./table-filter-button.svelte"

  let {
    class: className,
    column,
    title: ownTitle,
    multiple = false,
    options = [],
    trigger,
  }: DateFilterProps & {
    column: DataTableColumn<TData, TValue>
    /**
     * Extra choices beside the calendar, for rows a day cannot find, such as
     * `{ label: "To be announced", value: "tba" }`. A choice finds rows whose
     * cell is that text; `"empty"` finds rows with no date. The filter value
     * is the dates and then the choices: `[from, to, "tba"]`. A value must not
     * read as a date.
     */
    options?: Option[]
    trigger?: TriggerSnippet
  } = $props()

  useTableFeature({ enableFilters: true })

  const title = $derived(columnTitle(column, column.id, ownTitle))
  const values = $derived.by((): unknown[] => {
    const value = rangeFilterValue(column.getFilterValue?.())
    return Array.isArray(value) ? value : value == null ? [] : [value]
  })
  const choices = $derived(values.filter(isDateChoice))
  const stored = $derived(values.filter(day => !isDateChoice(day)))
  const dates = $derived(stored.slice(0, multiple ? 2 : 1).map(toDate))
  const text = $derived(
    [
      dateText(dates),
      ...options
        .filter(({ value }) => choices.includes(value))
        .map(({ label }) => label),
    ]
      .filter(Boolean)
      .join(", "),
  )

  const setFilter = (next: unknown[]) =>
    column.setFilterValue(next.length > 0 ? next : undefined)

  function pickDates(days: number[]) {
    // With `multiple`, dates and choices add up. Else one thing is on.
    if (multiple) setFilter([...days, ...choices])
    else column.setFilterValue(days[0])
  }

  function toggleChoice(value: string) {
    const isOn = choices.includes(value)
    const others = multiple
      ? [...stored, ...choices.filter(choice => choice !== value)]
      : []
    setFilter(isOn ? others : [...others, value])
  }
</script>

<Popover>
  <PopoverTrigger class={className} onmousedown={focusTrigger}>
    {#snippet child({ props: button })}
      {#if trigger}
        {@render trigger({ props: button })}
      {:else}
        <TableFilterButton
          {...button}
          {title}
          isActive={!!text}
          onClear={() => column.setFilterValue(undefined)}
        >
          {#snippet icon()}<CalendarIcon class="size-4" />{/snippet}
          {#if text}
            <Separator orientation="vertical" class="mx-0.5 h-4" />
            <span class="truncate">{text}</span>
          {/if}
        </TableFilterButton>
      {/if}
    {/snippet}
  </PopoverTrigger>
  <PopoverContent align="start" class="w-auto gap-0 p-0 sm:flex-row">
    {#if options.length}
      <div
        role="group"
        aria-label={`${title} choices`}
        class="flex flex-col gap-1 border-b p-2 sm:border-r sm:border-b-0"
      >
        {#each uniqueBy(options, ({ value }) => value) as option (option.value)}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={choices.includes(option.value)}
            class="justify-start font-normal"
            onclick={() => toggleChoice(option.value)}
          >
            <Check
              class={cn(
                "size-4",
                !choices.includes(option.value) && "invisible",
              )}
            />
            {option.label}
          </Button>
        {/each}
      </div>
    {/if}
    <TableDateCalendar
      {dates}
      range={multiple}
      label={title}
      onSelect={pickDates}
    />
  </PopoverContent>
</Popover>
