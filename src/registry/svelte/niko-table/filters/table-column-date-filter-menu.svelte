<script lang="ts" generics="TData extends RowData, TValue">
  /** A button in a column's header that opens a calendar to filter it. */
  import CalendarIcon from "@lucide/svelte/icons/calendar"
  import CalendarX2 from "@lucide/svelte/icons/calendar-x-2"
  import type { RowData } from "@tanstack/svelte-table"
  import {
    Popover,
    PopoverContent,
    PopoverTrigger,
  } from "#lib/components/ui/popover/index.js"
  import { focusTrigger } from "../lib/focus-trigger.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type { DataTableColumn, DateFilterProps } from "../types.js"
  import TableColumnDateFilterOptions from "./table-column-date-filter-options.svelte"
  import TableColumnFilterTrigger from "./table-column-filter-trigger.svelte"

  let {
    class: className,
    ...props
  }: DateFilterProps & { column: DataTableColumn<TData, TValue> } = $props()

  useTableFeature({ enableFilters: true })

  const Icon = $derived(
    (props.column.getIsFiltered?.() ?? false) ? CalendarX2 : CalendarIcon,
  )
</script>

<Popover>
  <PopoverTrigger class={className} onmousedown={focusTrigger}>
    {#snippet child({ props: button })}
      <TableColumnFilterTrigger {...button} column={props.column}>
        <Icon class="size-3.5" />
        <span class="sr-only">Filter by date</span>
      </TableColumnFilterTrigger>
    {/snippet}
  </PopoverTrigger>
  <PopoverContent align="end" class="w-auto p-0">
    <TableColumnDateFilterOptions {...props} withSeparator={false} />
  </PopoverContent>
</Popover>
