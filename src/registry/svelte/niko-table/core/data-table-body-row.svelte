<script lang="ts" generics="TData extends RowData">
  /**
   * One row, for every kind of body. It reads its own state, so selecting one
   * row redraws nothing in the others. Other attributes go on the `<tr>`, for a
   * body that measures or marks it.
   */
  import type { ClassValue, HTMLAttributes } from "svelte/elements"
  import type { RowData } from "@tanstack/svelte-table"
  import { TableCell, TableRow } from "#lib/components/ui/table/index.js"
  import { cn } from "#lib/utils.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import { ROW } from "../hooks/use-flash-and-scroll.svelte.js"
  import type { DataTableCell, DataTableRow } from "../types.js"
  import DataTableCellContent from "./data-table-cell-content.svelte"
  import DataTableGroupedCell from "./data-table-grouped-cell.svelte"

  let {
    row,
    displayIndex,
    isClickable = false,
    class: className,
    cellClass,
    ...rest
  }: Omit<HTMLAttributes<HTMLTableRowElement>, "class"> & {
    row: DataTableRow<TData>
    /** Its place among the rows shown. */
    displayIndex: number
    isClickable?: boolean
    class?: ClassValue
    cellClass?: (row: TData, columnId: string) => string | undefined
  } = $props()

  const context = useDataTable<TData>()
  const isExpanded = $derived(row.getIsExpanded?.() ?? false)
  const isSelected = $derived(row.getIsSelected?.() ?? false)
  const flashing = $derived(context.flashing.get(row.id))
  // Only while rows are grouped: a parent in a tree counts as aggregated too,
  // and would lose its own cells.
  const isGrouping = $derived(!!context.table.atoms.grouping?.get().length)

  const boxOf = (id: string) => context.layout.columns.get(id)
  const isGrouped = (cell: DataTableCell<TData>) =>
    isGrouping && cell.getIsGrouped()
  const isFlashing = (id: string) => !!(flashing?.has(ROW) || flashing?.has(id))
</script>

<TableRow
  {...rest}
  data-row-index={displayIndex}
  data-row-id={row.id}
  data-row-type={(row.original as { rowType?: string }).rowType}
  data-parity={displayIndex % 2 === 0 ? "even" : "odd"}
  data-expanded={isExpanded ? "true" : undefined}
  data-state={isSelected ? "selected" : undefined}
  class={cn(
    "group data-[context-menu-open]:bg-muted/50",
    isClickable && "cursor-pointer",
    className,
  )}
>
  {#each row.getVisibleCells() as cell (cell.id)}
    <TableCell
      data-col-id={cell.column.id}
      data-flash={isFlashing(cell.column.id) ? "true" : undefined}
      style={[
        boxOf(cell.column.id)?.cellStyle,
        isFlashing(cell.column.id) && "animation:niko-row-flash 1.2s ease-out",
      ]
        .filter(Boolean)
        .join(";") || undefined}
      class={cn(
        // A grouped cell keeps its button and its count in view.
        !isGrouped(cell) && "truncate",
        boxOf(cell.column.id)?.isPinned &&
          "bg-background group-hover:bg-muted/50 group-has-aria-expanded:bg-muted/50 group-data-[context-menu-open]:bg-muted/50 group-data-[state=selected]:bg-muted",
        cellClass?.(row.original, cell.column.id),
      )}
    >
      {#if isGrouped(cell)}
        <DataTableGroupedCell {cell} />
      {:else if !isGrouping || !cell.getIsPlaceholder()}
        <DataTableCellContent
          {cell}
          isAggregated={isGrouping && cell.getIsAggregated()}
        />
      {/if}
    </TableCell>
  {/each}
</TableRow>

<style>
  @keyframes -global-niko-row-flash {
    /* Not see-through: other cells scroll under a pinned one. No `to`: it ends
       on the cell's own colour. */
    from {
      background-color: color-mix(
        in oklab,
        var(--primary) 24%,
        var(--background)
      );
    }
  }
</style>
