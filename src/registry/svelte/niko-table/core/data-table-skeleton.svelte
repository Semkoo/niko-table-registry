<script lang="ts">
  /** Placeholder rows, shown while the root's `isLoading` is on. */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { Skeleton } from "#lib/components/ui/skeleton/index.js"
  import { TableCell, TableRow } from "#lib/components/ui/table/index.js"
  import { cn } from "#lib/utils.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"

  let {
    class: className,
    colSpan,
    rows = 5,
    cellClass,
    skeletonClass,
    children,
  }: {
    class?: ClassValue
    colSpan?: number
    /** Match your page size, so the table does not jump. */
    rows?: number
    cellClass?: ClassValue
    skeletonClass?: ClassValue
    /** One row with this in it, in place of the grey bars. */
    children?: Snippet
  } = $props()

  const context = useDataTable()
  const visibleColumns = $derived(context.table.getVisibleLeafColumns())
</script>

{#if context.isLoading && children}
  <TableRow>
    <TableCell
      colspan={colSpan ?? (visibleColumns.length || context.columns.length)}
      class={cn("h-24 text-center", className)}
    >
      {@render children()}
    </TableCell>
  </TableRow>
{:else if context.isLoading}
  {#each { length: rows }}
    <TableRow>
      {#each visibleColumns as column (column.id)}
        <TableCell
          class={cn(cellClass, className)}
          style={context.layout.columns.get(column.id)?.cellStyle}
        >
          <Skeleton class={cn("h-4 w-full", skeletonClass)} />
        </TableCell>
      {/each}
    </TableRow>
  {/each}
{/if}
