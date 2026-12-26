<script lang="ts" generics="TData extends RowData, TValue">
  /** A column's title, cut off with an ellipsis when it does not fit. */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import type { RowData } from "@tanstack/svelte-table"
  import { cn } from "#lib/utils.js"
  import { columnTitle } from "../lib/column-title.js"
  import type { DataTableColumn } from "../types.js"

  let {
    class: className,
    column,
    title,
    children,
  }: {
    class?: ClassValue
    column: DataTableColumn<TData, TValue>
    title?: string
    children?: Snippet
  } = $props()
</script>

<div
  data-slot="column-title"
  class={cn(
    "min-w-0 truncate py-0.5 text-sm font-semibold transition-colors",
    className,
  )}
>
  {#if children}{@render children()}{:else}{columnTitle(
      column,
      column.id,
      title,
    )}{/if}
</div>
