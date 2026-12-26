<script lang="ts" generics="TData extends RowData">
  /**
   * Lets users describe filters in their own words. A model turns the words into
   * the same filters the filter menu makes, on top of the ones already on. Nest
   * the pieces you want: they read their state from here.
   *
   * @example
   * <TableFilterPrompt {table} {models}>
   *   <TableFilterPromptInput />
   *   <TableFilterPromptSetup />
   *   <TableFilterPromptStatus />
   * </TableFilterPrompt>
   */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import type { RowData } from "@tanstack/svelte-table"
  import { cn } from "#lib/utils.js"
  import {
    provideFilterPrompt,
    useFilterPrompt,
    type TableFilterPromptProps,
  } from "../hooks/use-filter-prompt.svelte.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type { DataTableInstance } from "../types.js"

  let {
    class: className,
    table,
    models,
    filters = $bindable(),
    children,
  }: TableFilterPromptProps<TData> & {
    class?: ClassValue
    table: DataTableInstance<TData>
    children?: Snippet
  } = $props()

  useTableFeature({ enableFilters: true })
  provideFilterPrompt(
    useFilterPrompt<TData>(
      () => table,
      () => models,
      () => filters,
      next => (filters = next),
    ),
  )
</script>

<div class={cn("flex w-full flex-col gap-2", className)}>
  {@render children?.()}
</div>
