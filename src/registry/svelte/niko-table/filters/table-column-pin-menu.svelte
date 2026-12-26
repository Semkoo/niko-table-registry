<script lang="ts" generics="TData extends RowData, TValue">
  /** A button that pins its column to a side. Shows on hover, focus and while pinned. */
  import type { ClassValue } from "svelte/elements"
  import Pin from "@lucide/svelte/icons/pin"
  import type { RowData } from "@tanstack/svelte-table"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import { cn } from "#lib/utils.js"
  import type { DataTableColumn } from "../types.js"
  import TableColumnPinOptions from "./table-column-pin-options.svelte"

  let {
    class: className,
    column,
  }: { class?: ClassValue; column: DataTableColumn<TData, TValue> } = $props()
</script>

{#if column.getCanPin()}
  <DropdownMenu>
    <DropdownMenuTrigger>
      {#snippet child({ props })}
        <Button
          {...props}
          type="button"
          variant="ghost"
          size="icon"
          class={cn(
            "size-7 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100",
            column.getIsPinned()
              ? "text-primary opacity-100"
              : "opacity-0 dark:text-muted-foreground",
            className,
          )}
        >
          <Pin class="size-4" />
          <span class="sr-only">Pin column</span>
        </Button>
      {/snippet}
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-48">
      <TableColumnPinOptions {column} withSeparator={false} />
    </DropdownMenuContent>
  </DropdownMenu>
{/if}
