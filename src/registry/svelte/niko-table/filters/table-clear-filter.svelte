<script lang="ts" generics="TData extends RowData">
  /** A reset button that shows only while there is something to reset. */
  import type { ClassValue } from "svelte/elements"
  import X from "@lucide/svelte/icons/x"
  import type { RowData } from "@tanstack/svelte-table"
  import { Button } from "#lib/components/ui/button/index.js"
  import { cn } from "#lib/utils.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type { DataTableInstance, TableClearFilterProps } from "../types.js"

  let {
    class: className,
    table,
    variant = "outline",
    size = "sm",
    showIcon = true,
    enableResetColumnFilters = true,
    enableResetGlobalFilter = true,
    enableResetSorting = true,
    excludeColumnIds = [],
    children,
  }: TableClearFilterProps & {
    class?: ClassValue
    table: DataTableInstance<TData>
  } = $props()

  useTableFeature({ enableFilters: true })

  /** Whether the table left the sort or the filters it started with. */
  const differs = (now: unknown[] = [], start: unknown[] = []) =>
    JSON.stringify(now) !== JSON.stringify(start)

  const hasAnythingToReset = $derived.by(() => {
    const { columnFilters, globalFilter, sorting } = table.atoms
    const start = table.initialState
    const search = globalFilter?.get()
    return (
      (enableResetColumnFilters &&
        (excludeColumnIds.length > 0
          ? columnFilters
              ?.get()
              .some(filter => !excludeColumnIds.includes(filter.id))
          : differs(columnFilters?.get(), start.columnFilters))) ||
      // Spaces alone cannot be seen in the box, so they do not count.
      (enableResetGlobalFilter &&
        !!(typeof search === "string" ? search.trim() : search)) ||
      (enableResetSorting && differs(sorting?.get(), start.sorting))
    )
  })

  function reset() {
    if (enableResetColumnFilters) {
      if (excludeColumnIds.length > 0) {
        table.setColumnFilters?.(filters =>
          filters.filter(filter => excludeColumnIds.includes(filter.id)),
        )
      } else {
        table.resetColumnFilters?.()
      }
    }
    if (enableResetGlobalFilter) table.setGlobalFilter?.("")
    if (enableResetSorting) table.resetSorting?.()
  }
</script>

{#if hasAnythingToReset}
  <Button
    type="button"
    {variant}
    {size}
    class={cn("h-8", className)}
    onclick={reset}
  >
    {#if showIcon}<X class="mr-2 h-4 w-4" />{/if}
    {#if children}{@render children()}{:else}Reset{/if}
  </Button>
{/if}
