<script lang="ts" generics="TData extends RowData, TValue">
  /** A button with a column's sort choices. */
  import type { ClassValue } from "svelte/elements"
  import type { RowData } from "@tanstack/svelte-table"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import { cn } from "#lib/utils.js"
  import { SORT_ICONS, type SortIconVariant } from "../config/data-table.js"
  import { FILTER_VARIANTS } from "../lib/constants.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type { DataTableColumn, DataTableInstance } from "../types.js"
  import TableColumnSortOptions from "./table-column-sort-options.svelte"

  let {
    class: className,
    column,
    table,
    variant,
  }: {
    class?: ClassValue
    column: DataTableColumn<TData, TValue>
    /** Shows the place in the sort when sorting by several columns. */
    table?: DataTableInstance<TData>
    /** Which icons and words to use. Defaults to the column's variant. */
    variant?: SortIconVariant
  } = $props()

  useTableFeature({ enableSorting: true })

  const sorted = $derived(column.getIsSorted())
  const Icon = $derived.by(() => {
    const kind =
      variant ?? column.columnDef.meta?.variant ?? FILTER_VARIANTS.TEXT
    const icons = SORT_ICONS[kind] ?? SORT_ICONS[FILTER_VARIANTS.TEXT]
    return icons[sorted || "unsorted"]
  })
  const place = $derived(
    (table?.atoms.sorting.get().length ?? 0) > 1
      ? column.getSortIndex() + 1
      : 0,
  )
</script>

{#if column.getCanSort()}
  <DropdownMenu>
    <DropdownMenuTrigger>
      {#snippet child({ props })}
        <Button
          {...props}
          type="button"
          variant="ghost"
          size="icon"
          class={cn(
            "size-7 transition-opacity dark:text-muted-foreground",
            sorted && "text-primary",
            className,
          )}
        >
          <div class="relative flex items-center justify-center">
            <Icon class="size-4" />
            {#if place > 0}
              <span
                class="absolute -top-1 -right-2 flex size-3 items-center justify-center rounded-full bg-primary text-[9px] text-primary-foreground"
              >
                {place}
              </span>
            {/if}
          </div>
          <span class="sr-only">Sort column</span>
        </Button>
      {/snippet}
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-48">
      <TableColumnSortOptions
        {column}
        {table}
        {variant}
        withSeparator={false}
      />
    </DropdownMenuContent>
  </DropdownMenu>
{/if}
