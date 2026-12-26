<script lang="ts" generics="TData extends RowData, TValue">
  /**
   * A button that opens a list of a column's values to filter by. Put your own
   * button in the `trigger` snippet to replace the default one.
   */
  import type { RowData } from "@tanstack/svelte-table"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import {
    Popover,
    PopoverContent,
    PopoverTrigger,
  } from "#lib/components/ui/popover/index.js"
  import { Separator } from "#lib/components/ui/separator/index.js"
  import { focusTrigger } from "../lib/focus-trigger.js"
  import { columnTitle } from "../lib/column-title.js"
  import { facetedOptions } from "../lib/faceted-options.js"
  import { uniqueBy } from "../lib/unique.js"
  import { useTableFacetedFilter } from "../hooks/use-table-faceted-filter.svelte.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type {
    DataTableColumn,
    DataTableInstance,
    FacetedFilterProps,
    Option,
    TriggerSnippet,
  } from "../types.js"
  import TableFacetedFilterContent from "./table-faceted-filter-content.svelte"
  import TableFilterButton from "./table-filter-button.svelte"

  let props: FacetedFilterProps & {
    column: DataTableColumn<TData, TValue>
    table: DataTableInstance<TData>
    /** Leaves out options with a count of 0, unless they are selected. */
    hideEmpty?: boolean
    trigger?: TriggerSnippet
  } = $props()

  useTableFeature({ enableFilters: true })

  let isOpen = $state(false)
  let search = $state("")
  function setOpen(open: boolean) {
    // Here too: opened again before it has faded out, the list is the same one.
    if (open) search = ""
    isOpen = open
  }
  const title = $derived(
    columnTitle(props.column, props.column.id, props.title),
  )
  const filter = useTableFacetedFilter({
    column: () => props.column,
    multiple: () => props.multiple,
    onChange: value => props.onValueChange?.(value),
  })
  const picks = $derived(filter.selectedValues)

  // Walks every row, so only while the options are on screen. After closing,
  // the last ones stay for the fade-out.
  let last: Option[] = []
  const options = $derived.by(() => {
    if (!isOpen && (picks.size === 0 || picks.size > 2)) return last
    const all = uniqueBy(
      facetedOptions(props.table, props.column.id, props),
      ({ value }) => value,
    )
    last = props.hideEmpty
      ? all.filter(({ count, value }) => count !== 0 || picks.has(value))
      : all
    return last
  })

  function pick(option: Option) {
    filter.toggle(option)
    if (!props.multiple) isOpen = false
  }
</script>

{#snippet badge(text: string | number, className = "")}
  <Badge variant="secondary" class={["rounded-sm px-1 font-normal", className]}>
    {text}
  </Badge>
{/snippet}

<Popover bind:open={() => isOpen, setOpen}>
  <PopoverTrigger class={props.class} onmousedown={focusTrigger}>
    {#snippet child({ props: button })}
      {#if props.trigger}
        {@render props.trigger({ props: button })}
      {:else}
        <TableFilterButton
          {...button}
          {title}
          isActive={filter.hasFilter}
          onClear={filter.clear}
        >
          {#if picks.size > 0}
            <Separator orientation="vertical" class="mx-2 h-4" />
            {@render badge(picks.size, "lg:hidden")}
            <div class="hidden items-center gap-1 lg:flex">
              {#if picks.size > 2}
                {@render badge(`${picks.size} selected`)}
              {:else}
                {#each options.filter( ({ value }) => picks.has(value) ) as option (option.value)}
                  {@render badge(option.label)}
                {/each}
              {/if}
            </div>
          {/if}
        </TableFilterButton>
      {/if}
    {/snippet}
  </PopoverTrigger>
  <PopoverContent class="w-52 p-0" align="start">
    <TableFacetedFilterContent
      bind:search
      {title}
      {options}
      selectedValues={picks}
      hasFilter={filter.hasFilter}
      multiple={props.multiple}
      onSelect={pick}
      onReset={filter.clear}
    />
  </PopoverContent>
</Popover>
