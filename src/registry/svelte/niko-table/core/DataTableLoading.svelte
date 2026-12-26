<script lang="ts">
  /** One "Loading..." row, shown while the root's `isLoading` is on. */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { TableCell, TableRow } from "#lib/components/ui/table/index.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"

  let {
    class: className = "h-24 text-center",
    colSpan,
    children,
  }: { class?: ClassValue; colSpan?: number; children?: Snippet } = $props()

  const context = useDataTable()
  const span = $derived(
    colSpan ??
      (context.table.getVisibleLeafColumns().length || context.columns.length),
  )
</script>

{#if context.isLoading}
  <TableRow>
    <TableCell colspan={span} class={className}>
      {#if children}
        {@render children()}
      {:else}
        <div class="flex items-center justify-center gap-2">
          <div
            class="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent"
          ></div>
          <span class="text-sm text-muted-foreground">Loading...</span>
        </div>
      {/if}
    </TableCell>
  </TableRow>
{/if}
