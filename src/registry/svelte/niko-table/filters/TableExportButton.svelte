<script lang="ts" generics="TData extends RowData">
  /** Downloads the table as a CSV file. Its text goes in the children. */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import Download from "@lucide/svelte/icons/download"
  import type { RowData } from "@tanstack/svelte-table"
  import { Button } from "#lib/components/ui/button/index.js"
  import { cn } from "#lib/utils.js"
  import {
    exportTableToCSV,
    type TableExportButtonProps,
  } from "../lib/export-csv.js"
  import type { DataTableInstance } from "../types.js"

  let {
    class: className,
    table,
    variant = "outline",
    size = "sm",
    showIcon = true,
    children,
    ...options
  }: TableExportButtonProps & {
    class?: ClassValue
    table: DataTableInstance<TData>
    children?: Snippet
  } = $props()
</script>

<Button
  type="button"
  {variant}
  {size}
  class={cn(className)}
  onclick={() => exportTableToCSV(table, options)}
>
  {#if showIcon}<Download class="mr-2 h-4 w-4" aria-hidden="true" />{/if}
  {#if children}{@render children()}{:else}Export CSV{/if}
</Button>
