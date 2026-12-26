<script lang="ts">
  /** The built-in cells of a group's row. A row of your own can use them too. */
  import ChevronRight from "@lucide/svelte/icons/chevron-right"
  import { Button } from "#lib/components/ui/button/index.js"
  import { TableCell } from "#lib/components/ui/table/index.js"
  import { cn } from "#lib/utils.js"
  import { useDataTableGroupRow } from "../hooks/grouped-rows.svelte.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import DataTableCellContent from "./data-table-cell-content.svelte"

  const context = useDataTable()
  const group = useDataTableGroupRow()
  const boxOf = (id: string) => context.layout.columns.get(id)
</script>

{#each group.row.getVisibleCells() as cell (cell.id)}
  <TableCell
    data-col-id={cell.column.id}
    style={boxOf(cell.column.id)?.cellStyle}
    class={cn(
      "truncate",
      // Not see-through: other cells scroll under it.
      boxOf(cell.column.id)?.isPinned && "bg-muted",
    )}
  >
    {#if cell.getIsGrouped()}
      <div class="flex min-w-0 items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-expanded={group.isExpanded}
          aria-label={`${group.isExpanded ? "Collapse" : "Expand"} the ${group.groupLabel} group`}
          onclick={() => group.toggle()}
        >
          <ChevronRight
            class={cn(
              "size-3.5 transition-transform",
              group.isExpanded && "rotate-90",
            )}
          />
        </Button>
        <span
          class="truncate font-medium"
          title={group.groupLabel || undefined}
        >
          <DataTableCellContent {cell} />
        </span>
        <span class="shrink-0 text-xs text-muted-foreground">
          · {group.count}
          {group.count === 1 ? "row" : "rows"}
        </span>
      </div>
    {:else if cell.getIsAggregated()}
      <DataTableCellContent {cell} isAggregated />
    {/if}
  </TableCell>
{/each}
