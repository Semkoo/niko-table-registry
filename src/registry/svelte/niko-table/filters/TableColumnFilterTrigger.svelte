<script lang="ts" generics="TData extends RowData, TValue">
  /** The button of a column's filter: a funnel, unless you give children. */
  import type { ComponentProps } from "svelte"
  import Funnel from "@lucide/svelte/icons/funnel"
  import FunnelX from "@lucide/svelte/icons/funnel-x"
  import type { RowData } from "@tanstack/svelte-table"
  import { Button } from "#lib/components/ui/button/index.js"
  import { cn } from "#lib/utils.js"
  import type { DataTableColumn } from "../types.js"

  let {
    class: className,
    column,
    variant = "ghost",
    size = "icon",
    children,
    ...props
  }: ComponentProps<typeof Button> & {
    column: DataTableColumn<TData, TValue>
  } = $props()

  const isFiltered = $derived(column.getIsFiltered?.() ?? false)
  const Icon = $derived(isFiltered ? FunnelX : Funnel)
</script>

<Button
  {...props}
  type="button"
  {variant}
  {size}
  class={cn(
    size === "icon" && "size-7",
    "transition-opacity dark:text-muted-foreground",
    isFiltered && "text-primary",
    className,
  )}
>
  {#if children}
    {@render children()}
  {:else}
    <Icon class="size-3.5" />
    <span class="sr-only">Filter column</span>
  {/if}
</Button>
