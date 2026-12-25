<script lang="ts" generics="TData extends RowData">
  /**
   * One row, for every kind of body. It reads its own state, so selecting one
   * row redraws nothing in the others.
   */
  import type { ComponentProps } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { FlexRender, type RowData } from "@tanstack/svelte-table"
  import { TableCell, TableRow } from "#lib/components/ui/table/index.js"
  import { cn } from "#lib/utils.js"
  import { useDataTable } from "../lib/use-data-table.svelte.js"
  import type { DataTableFeatures } from "../lib/data-table-features.js"
  import type { DataTableRow } from "../types.js"

  /** `FlexRender` takes a cell's `cell` only as what a header takes too. */
  type Content = ComponentProps<
    typeof FlexRender<DataTableFeatures, TData, unknown>
  >["content"]

  let {
    row,
    displayIndex,
    isClickable = false,
    class: className,
    cellClass,
  }: {
    row: DataTableRow<TData>
    /** Its place among the rows shown. */
    displayIndex: number
    isClickable?: boolean
    class?: ClassValue
    cellClass?: (row: TData, columnId: string) => string | undefined
  } = $props()

  const context = useDataTable<TData>()
  const boxOf = (id: string) => context.layout.columns.get(id)
  const isExpanded = $derived(row.getIsExpanded?.() ?? false)
  const isSelected = $derived(row.getIsSelected?.() ?? false)
</script>

<TableRow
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
      style={boxOf(cell.column.id)?.cellStyle}
      class={cn(
        "truncate",
        boxOf(cell.column.id)?.isPinned &&
          "bg-background group-hover:bg-muted/50 group-has-aria-expanded:bg-muted/50 group-data-[context-menu-open]:bg-muted/50 group-data-[state=selected]:bg-muted",
        cellClass?.(row.original, cell.column.id),
      )}
    >
      <!-- Not `<FlexRender {cell}>`: that takes a parent in a tree for a group,
           and leaves its own cells out. -->
      <FlexRender
        content={cell.column.columnDef.cell as Content}
        context={cell.getContext()}
      />
    </TableCell>
  {/each}
</TableRow>
