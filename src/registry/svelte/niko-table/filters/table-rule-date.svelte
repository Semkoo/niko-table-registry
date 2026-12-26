<script lang="ts" generics="TData extends RowData">
  /** The value of a filter rule on a date column: a day, or two for a range. */
  import type { ClassValue } from "svelte/elements"
  import CalendarIcon from "@lucide/svelte/icons/calendar"
  import type { RowData } from "@tanstack/svelte-table"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    Popover,
    PopoverContent,
    PopoverTrigger,
  } from "#lib/components/ui/popover/index.js"
  import { cn } from "#lib/utils.js"
  import { FILTER_OPERATORS } from "../lib/constants.js"
  import { dateText, toDate } from "../lib/date-filter.js"
  import { focusTrigger } from "../lib/focus-trigger.js"
  import { useRuleEditor } from "../hooks/use-rule-editor.svelte.js"
  import type { ExtendedColumnFilter } from "../types.js"
  import TableDateCalendar from "./table-date-calendar.svelte"

  let {
    rule,
    title,
    class: className,
  }: {
    rule: ExtendedColumnFilter<TData>
    /** The column's title. */
    title: string
    class?: ClassValue
  } = $props()

  const editor = useRuleEditor<TData>()

  const isRange = $derived(rule.operator === FILTER_OPERATORS.BETWEEN)
  const dates = $derived(
    [rule.value]
      .flat()
      .slice(0, isRange ? 2 : 1)
      .map(toDate),
  )

  function pick(days: number[]) {
    const value = days.map(String)
    editor.update(rule, { value: isRange ? value : (value[0] ?? "") })
  }
</script>

<Popover>
  <PopoverTrigger onmousedown={focusTrigger}>
    {#snippet child({ props })}
      <Button
        {...props}
        type="button"
        aria-label={`${title} date filter`}
        variant="outline"
        size="sm"
        class={cn(className)}
      >
        <CalendarIcon />
        <span class="truncate">{dateText(dates) || "Pick a date"}</span>
      </Button>
    {/snippet}
  </PopoverTrigger>
  <PopoverContent align="start" class="w-auto p-0">
    <TableDateCalendar {dates} range={isRange} label={title} onSelect={pick} />
  </PopoverContent>
</Popover>
