<script lang="ts" generics="TData extends RowData, TValue">
  /** The pin choices for a column's menu. */
  import type { ClassValue } from "svelte/elements"
  import Check from "@lucide/svelte/icons/check"
  import Pin from "@lucide/svelte/icons/pin"
  import PinOff from "@lucide/svelte/icons/pin-off"
  import type { RowData } from "@tanstack/svelte-table"
  import {
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuSeparator,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import { cn } from "#lib/utils.js"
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

  const sides = [
    { side: "start", label: "Pin to Left", tilt: "-rotate-45" },
    { side: "end", label: "Pin to Right", tilt: "rotate-45" },
  ] as const
  const pinned = $derived(column.getIsPinned())
</script>

{#if column.getCanPin()}
  {#if withSeparator}<DropdownMenuSeparator />{/if}
  <DropdownMenuGroup class={className}>
    <TableColumnOptionsLabel>
      <span>Column Pin</span>
      {#snippet help()}Pin column to left or right side{/snippet}
    </TableColumnOptionsLabel>
    {#each sides as { side, label, tilt } (side)}
      <DropdownMenuItem
        class={cn(pinned === side && "bg-accent text-accent-foreground")}
        onSelect={() => column.pin(side)}
      >
        <Pin class={cn("mr-2 size-4 text-muted-foreground/70", tilt)} />
        <span class="flex-1">{label}</span>
        {#if pinned === side}<Check class="ml-2 size-4" />{/if}
      </DropdownMenuItem>
    {/each}
    {#if pinned}
      <DropdownMenuItem onSelect={() => column.pin(false)}>
        <PinOff class="mr-2 size-4 text-muted-foreground/70" />
        Unpin
      </DropdownMenuItem>
    {/if}
  </DropdownMenuGroup>
{/if}
