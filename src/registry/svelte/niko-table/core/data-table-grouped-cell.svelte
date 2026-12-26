<script lang="ts" generics="TData extends RowData">
  /** The value a group shares, in its own column, with a button to open it. */
  import type { RowData } from "@tanstack/svelte-table"
  import ChevronRight from "@lucide/svelte/icons/chevron-right"
  import { Button } from "#lib/components/ui/button/index.js"
  import { cn } from "#lib/utils.js"
  import type { DataTableCell } from "../types.js"
  import DataTableCellContent from "./data-table-cell-content.svelte"

  let { cell }: { cell: DataTableCell<TData> } = $props()

  const isExpanded = $derived(cell.row.getIsExpanded())
</script>

<div class="flex min-w-0 items-center gap-1">
  {#if cell.row.getCanExpand()}
    <Button
      type="button"
      variant="ghost"
      size="icon"
      class="size-7 shrink-0 dark:text-muted-foreground"
      aria-expanded={isExpanded}
      aria-label={isExpanded ? "Collapse group" : "Expand group"}
      onclick={() => cell.row.toggleExpanded()}
    >
      <ChevronRight class={cn("size-4", isExpanded && "rotate-90")} />
    </Button>
  {/if}
  <span class="truncate"><DataTableCellContent {cell} /></span>
  <span class="shrink-0 text-muted-foreground tabular-nums">
    ({cell.row.subRows.length})
  </span>
</div>
