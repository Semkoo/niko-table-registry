<script lang="ts" generics="TData extends RowData, TValue">
  /** The "Hide Column" choice for a column's menu. */
  import type { ClassValue } from "svelte/elements"
  import EyeOff from "@lucide/svelte/icons/eye-off"
  import type { RowData } from "@tanstack/svelte-table"
  import {
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuSeparator,
  } from "#lib/components/ui/dropdown-menu/index.js"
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
</script>

{#if column.getCanHide()}
  {#if withSeparator}<DropdownMenuSeparator />{/if}
  <DropdownMenuGroup class={className}>
    <TableColumnOptionsLabel>
      <span>Column Hide</span>
      {#snippet help()}Hide this column from view{/snippet}
    </TableColumnOptionsLabel>
    <DropdownMenuItem onSelect={() => column.toggleVisibility(false)}>
      <EyeOff class="mr-2 size-4 text-muted-foreground/70" />
      Hide Column
    </DropdownMenuItem>
  </DropdownMenuGroup>
{/if}
