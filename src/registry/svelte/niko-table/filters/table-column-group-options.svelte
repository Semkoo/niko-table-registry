<script lang="ts" generics="TData extends RowData, TValue">
  /** The "Group by" choice for a column's menu. */
  import type { ClassValue } from "svelte/elements"
  import Group from "@lucide/svelte/icons/group"
  import Ungroup from "@lucide/svelte/icons/ungroup"
  import type { RowData } from "@tanstack/svelte-table"
  import {
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuSeparator,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type { DataTableColumn } from "../types.js"
  import TableColumnOptionsLabel from "./table-column-options-label.svelte"

  let {
    class: className,
    column,
    withSeparator = true,
  }: {
    class?: ClassValue
    column: DataTableColumn<TData, TValue>
    withSeparator?: boolean
  } = $props()

  useTableFeature({ enableGrouping: true, enableExpanding: true })

  const isGrouped = $derived(column.getIsGrouped())
  const Icon = $derived(isGrouped ? Ungroup : Group)
</script>

{#if column.getCanGroup()}
  {#if withSeparator}<DropdownMenuSeparator />{/if}
  <DropdownMenuGroup class={className}>
    <TableColumnOptionsLabel>
      <span>Column Group</span>
      {#snippet help()}
        Group rows by this column's values. Nested groups follow the order you
        group columns.
      {/snippet}
    </TableColumnOptionsLabel>
    <DropdownMenuItem onSelect={() => column.toggleGrouping()}>
      <Icon class="mr-2 size-4 text-muted-foreground/70" />
      {isGrouped ? "Stop grouping by" : "Group by"}
    </DropdownMenuItem>
  </DropdownMenuGroup>
{/if}
