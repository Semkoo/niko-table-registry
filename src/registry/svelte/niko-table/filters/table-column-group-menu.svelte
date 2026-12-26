<script lang="ts" generics="TData extends RowData, TValue">
  /**
   * A button that groups the rows by its column. Shows on hover, focus and while
   * grouped.
   */
  import type { ClassValue } from "svelte/elements"
  import Group from "@lucide/svelte/icons/group"
  import type { RowData } from "@tanstack/svelte-table"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import { cn } from "#lib/utils.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type { DataTableColumn } from "../types.js"
  import TableColumnGroupOptions from "./table-column-group-options.svelte"

  let {
    class: className,
    column,
  }: { class?: ClassValue; column: DataTableColumn<TData, TValue> } = $props()

  useTableFeature({ enableGrouping: true, enableExpanding: true })
</script>

{#if column.getCanGroup()}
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
            column.getIsGrouped()
              ? "text-primary opacity-100"
              : "opacity-0 dark:text-muted-foreground",
            className,
          )}
        >
          <Group class="size-4" />
          <span class="sr-only">Group column</span>
        </Button>
      {/snippet}
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-48">
      <TableColumnGroupOptions {column} withSeparator={false} />
    </DropdownMenuContent>
  </DropdownMenu>
{/if}
