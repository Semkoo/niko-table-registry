<script lang="ts" generics="TData extends RowData, TValue">
  /** A button that hides its column. Shows on hover and focus. */
  import type { ClassValue } from "svelte/elements"
  import EyeOff from "@lucide/svelte/icons/eye-off"
  import type { RowData } from "@tanstack/svelte-table"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import { cn } from "#lib/utils.js"
  import type { DataTableColumn } from "../types.js"
  import TableColumnHideOptions from "./table-column-hide-options.svelte"

  let {
    class: className,
    column,
  }: { class?: ClassValue; column: DataTableColumn<TData, TValue> } = $props()
</script>

{#if column.getCanHide()}
  <DropdownMenu>
    <DropdownMenuTrigger>
      {#snippet child({ props })}
        <Button
          {...props}
          type="button"
          variant="ghost"
          size="icon"
          class={cn(
            "size-7 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 dark:text-muted-foreground",
            className,
          )}
        >
          <EyeOff class="size-4" />
          <span class="sr-only">Hide column</span>
        </Button>
      {/snippet}
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-48">
      <TableColumnHideOptions {column} withSeparator={false} />
    </DropdownMenuContent>
  </DropdownMenu>
{/if}
