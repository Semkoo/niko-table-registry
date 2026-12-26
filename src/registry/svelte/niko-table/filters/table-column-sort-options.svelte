<script lang="ts" generics="TData extends RowData, TValue">
  /** Sort choices for a column's menu. Shift adds the column to the sort. */
  import type { ClassValue } from "svelte/elements"
  import type { RowData } from "@tanstack/svelte-table"
  import Check from "@lucide/svelte/icons/check"
  import {
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuSeparator,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
  } from "#lib/components/ui/tooltip/index.js"
  import { cn } from "#lib/utils.js"
  import {
    SORT_ICONS,
    SORT_LABELS,
    type SortIconVariant,
  } from "../config/data-table.js"
  import { FILTER_VARIANTS } from "../lib/constants.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type { DataTableColumn, DataTableInstance } from "../types.js"
  import TableColumnOptionsLabel from "./table-column-options-label.svelte"

  let {
    class: className,
    column,
    table,
    variant,
    withSeparator = true,
  }: {
    class?: ClassValue
    column: DataTableColumn<TData, TValue>
    /** Shows the place in the sort when sorting by several columns. */
    table?: DataTableInstance<TData>
    /** Which icons and words to use. Defaults to the column's variant. */
    variant?: SortIconVariant
    withSeparator?: boolean
  } = $props()

  useTableFeature({ enableSorting: true })

  const kind = $derived(
    variant ?? column.columnDef.meta?.variant ?? FILTER_VARIANTS.TEXT,
  )
  const icons = $derived(SORT_ICONS[kind] ?? SORT_ICONS[FILTER_VARIANTS.TEXT])
  const labels = $derived(
    SORT_LABELS[kind] ?? SORT_LABELS[FILTER_VARIANTS.TEXT],
  )
  const sorted = $derived(column.getIsSorted())
  const place = $derived(
    (table?.atoms.sorting.get().length ?? 0) > 1
      ? column.getSortIndex() + 1
      : 0,
  )

  // `onSelect` gets an event of its own that does not know about Shift, and so
  // does the click that Enter makes: ask the key or pointer event before it.
  // Capture: the menu keeps keys to itself.
  let isShiftDown = false
  const followShift = (event: PointerEvent | KeyboardEvent) => {
    isShiftDown = event.shiftKey
  }

  const sort = (direction: "asc" | "desc") =>
    column.toggleSorting(
      direction === "desc",
      column.getCanMultiSort() && isShiftDown,
    )
</script>

<svelte:window
  onkeydowncapture={followShift}
  onkeyupcapture={followShift}
  onpointerdowncapture={followShift}
/>

{#if withSeparator}<DropdownMenuSeparator />{/if}
<DropdownMenuGroup class={className}>
  <TableColumnOptionsLabel>
    <span>Column Sort</span>
    {#if place > 0}
      <Tooltip>
        <TooltipTrigger>
          {#snippet child({ props })}
            <span
              {...props}
              tabindex="-1"
              class="flex size-4 cursor-help items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground"
            >
              {place}
            </span>
          {/snippet}
        </TooltipTrigger>
        <TooltipContent side="right">
          Sort priority (order in which columns are sorted)
        </TooltipContent>
      </Tooltip>
    {/if}
    {#snippet help()}TIP: Hold 'shift' key to enable multi sort{/snippet}
  </TableColumnOptionsLabel>
  {#each [["asc", icons.asc], ["desc", icons.desc]] as const as [direction, Icon] (direction)}
    <DropdownMenuItem
      class={cn(
        "flex items-center",
        sorted === direction && "bg-accent text-accent-foreground",
      )}
      onSelect={() => sort(direction)}
    >
      <Icon class="mr-2 size-4 text-muted-foreground/70" />
      <span class="flex-1">{labels[direction]}</span>
      {#if sorted === direction}<Check class="ml-2 size-4" />{/if}
    </DropdownMenuItem>
  {/each}
  {#if sorted}
    <DropdownMenuItem onSelect={() => column.clearSorting()}>
      <icons.unsorted class="mr-2 size-4 text-muted-foreground/70" />
      Clear Sort
    </DropdownMenuItem>
  {/if}
</DropdownMenuGroup>
