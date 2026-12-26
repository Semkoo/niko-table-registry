<script lang="ts" generics="TData extends RowData, TValue">
  /** A button in a column's header that opens a slider for its range. */
  import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal"
  import type { RowData } from "@tanstack/svelte-table"
  import {
    Popover,
    PopoverContent,
    PopoverTrigger,
  } from "#lib/components/ui/popover/index.js"
  import { focusTrigger } from "../lib/focus-trigger.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type { DataTableColumn, SliderFilterProps } from "../types.js"
  import TableColumnFilterTrigger from "./table-column-filter-trigger.svelte"
  import TableColumnSliderFilterOptions from "./table-column-slider-filter-options.svelte"

  let {
    class: className,
    ...props
  }: SliderFilterProps & { column: DataTableColumn<TData, TValue> } = $props()

  useTableFeature({ enableFilters: true })
</script>

<Popover>
  <PopoverTrigger class={className} onmousedown={focusTrigger}>
    {#snippet child({ props: button })}
      <TableColumnFilterTrigger {...button} column={props.column}>
        <SlidersHorizontal class="size-3.5" />
        <span class="sr-only">Filter by range</span>
      </TableColumnFilterTrigger>
    {/snippet}
  </PopoverTrigger>
  <PopoverContent align="end" class="w-56 p-0">
    <TableColumnSliderFilterOptions {...props} withSeparator={false} />
  </PopoverContent>
</Popover>
