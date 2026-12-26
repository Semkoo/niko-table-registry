<script lang="ts" generics="TData extends RowData, TValue">
  /**
   * A button that opens a slider to filter a column of numbers by a range. Put
   * your own button in the `trigger` snippet to replace the default one.
   */
  import type { RowData } from "@tanstack/svelte-table"
  import {
    Popover,
    PopoverContent,
    PopoverTrigger,
  } from "#lib/components/ui/popover/index.js"
  import { Separator } from "#lib/components/ui/separator/index.js"
  import { columnTitle } from "../lib/column-title.js"
  import { toNumber } from "../lib/filter-functions.js"
  import { focusTrigger } from "../lib/focus-trigger.js"
  import { cleanNumber } from "../lib/slider-range.js"
  import { useSliderFilter } from "../hooks/use-slider-filter.svelte.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type {
    DataTableColumn,
    SliderFilterProps,
    TriggerSnippet,
  } from "../types.js"
  import TableFilterButton from "./table-filter-button.svelte"
  import TableSliderFilterFields from "./table-slider-filter-fields.svelte"

  let {
    class: className,
    trigger,
    ...props
  }: SliderFilterProps & {
    column: DataTableColumn<TData, TValue>
    trigger?: TriggerSnippet
  } = $props()

  useTableFeature({ enableFilters: true })

  const slider = useSliderFilter(() => props)
  const title = $derived(
    columnTitle(props.column, props.column.id, props.title),
  )
  const format = (value: number) =>
    value.toLocaleString(undefined, { maximumFractionDigits: 0 })

  /** Rows in the range, among those the other filters leave. */
  const matchCount = $derived.by(() => {
    const [min, max] = slider.range
    return props.column.getFacetedRowModel?.().rows.filter(row => {
      const cell = row.getValue(props.column.id)
      if (cell == null) return false // blank is not 0
      const value = cleanNumber(toNumber(cell))
      return value >= min && value <= max
    }).length
  })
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
          isActive={!!slider.filter}
          onClear={() => (slider.filter = undefined)}
        >
          {#if slider.filter}
            <Separator orientation="vertical" class="mx-0.5 h-4" />
            {slider.filter.map(format).join(" - ")}
            {slider.unit}
          {/if}
        </TableFilterButton>
      {/if}
    {/snippet}
  </PopoverTrigger>
  <PopoverContent align="start" class="gap-3">
    <div class="flex h-5 items-center justify-between gap-2">
      <p class="leading-5 font-medium">{title}</p>
      {#if matchCount !== undefined}
        <span
          class="inline-flex h-5 items-center justify-center rounded-sm bg-secondary px-1.5 text-xs leading-none font-normal text-secondary-foreground tabular-nums"
        >
          {matchCount}
        </span>
      {/if}
    </div>
    <TableSliderFilterFields {...props} />
  </PopoverContent>
</Popover>
