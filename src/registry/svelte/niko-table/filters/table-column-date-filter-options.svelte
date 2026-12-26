<script lang="ts" generics="TData extends RowData, TValue">
  /** A calendar to filter a column of dates, for the column actions menu. */
  import type { RowData } from "@tanstack/svelte-table"
  import { Button } from "#lib/components/ui/button/index.js"
  import { DropdownMenuSeparator } from "#lib/components/ui/dropdown-menu/index.js"
  import { columnTitle } from "../lib/column-title.js"
  import { toDate } from "../lib/date-filter.js"
  import { rangeFilterValue } from "../lib/filter-functions.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type { DataTableColumn, DateFilterProps } from "../types.js"
  import TableColumnOptionsLabel from "./table-column-options-label.svelte"
  import TableDateCalendar from "./table-date-calendar.svelte"

  let {
    class: className,
    column,
    title: ownTitle,
    multiple = true,
    withSeparator = true,
  }: DateFilterProps & {
    column: DataTableColumn<TData, TValue>
    withSeparator?: boolean
  } = $props()

  useTableFeature({ enableFilters: true })

  const title = $derived(columnTitle(column, column.id, ownTitle))
  const heading = $derived(multiple ? "Date Range Filter" : "Date Filter")
  const dates = $derived.by(() => {
    const value = rangeFilterValue(column.getFilterValue?.())
    return (Array.isArray(value) ? value : [value])
      .slice(0, multiple ? 2 : 1)
      .map(toDate)
  })
  const setFilter = (days: number[]) =>
    column.setFilterValue(days.length > 0 ? days : undefined)
</script>

{#if withSeparator}<DropdownMenuSeparator />{/if}
<!-- Not `DropdownMenuGroup`: in a popover, there is no menu around this. -->
<div role="group" aria-label={heading} class={className}>
  <TableColumnOptionsLabel>
    <span>{heading}</span>
    {#snippet help()}
      {multiple ? "Select a date range" : "Select a date"} to filter - {title}
    {/snippet}
  </TableColumnOptionsLabel>
  <!-- The calendar handles its own keys. Escape still closes the menu. -->
  <div
    role="presentation"
    onkeydown={event => event.key === "Escape" || event.stopPropagation()}
  >
    <TableDateCalendar
      {dates}
      range={multiple}
      label={title}
      onSelect={setFilter}
    />
    <div class="px-2 pb-2">
      <Button
        type="button"
        aria-label={`Clear ${title} filter`}
        variant="outline"
        size="sm"
        class="w-full"
        onclick={() => setFilter([])}
      >
        Clear
      </Button>
    </div>
  </div>
</div>
