<script lang="ts">
  /** A "Loading more…" row at the end of the body, for infinite scroll. */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { TableCell, TableRow } from "#lib/components/ui/table/index.js"
  import { cn } from "#lib/utils.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"

  let {
    class: className,
    colSpan,
    isFetching,
    children,
  }: {
    class?: ClassValue
    colSpan?: number
    /** Whether the next page is being fetched. */
    isFetching: boolean
    children?: Snippet
  } = $props()

  const context = useDataTable()
  const span = $derived(
    colSpan ??
      (context.table.getVisibleLeafColumns().length || context.columns.length),
  )
</script>

{#if isFetching}
  <TableRow data-slot="datatable-loading-more-row">
    <TableCell
      colspan={span}
      class={cn("text-center text-xs text-muted-foreground", className)}
    >
      <span class="inline-flex items-center justify-center gap-2 py-3">
        <span
          class="inline-block size-3.5 animate-spin rounded-full border-2 border-muted-foreground/60 border-t-transparent"
        ></span>
        {#if children}{@render children()}{:else}Loading more…{/if}
      </span>
    </TableCell>
  </TableRow>
{/if}
