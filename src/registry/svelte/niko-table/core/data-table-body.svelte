<script lang="ts" generics="TData extends RowData">
  import { getContext, type Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import type { RowData } from "@tanstack/svelte-table"
  import { TableBody } from "#lib/components/ui/table/index.js"
  import { rowDragKey, withDragged, type RowDrag } from "../lib/drag.js"
  import { resolveRowFromClick } from "../lib/row-click.js"
  import { uniqueKeys } from "../lib/unique.js"
  import {
    useBodyScroll,
    type BodyScrollProps,
  } from "../hooks/use-body-scroll.svelte.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import DataTableBodyRow from "./data-table-body-row.svelte"
  import DataTableExpandedRow from "./data-table-expanded-row.svelte"
  import DataTableGroupedRow from "./data-table-grouped-row.svelte"

  let {
    class: className,
    scrollThreshold = 50,
    rowClass,
    cellClass,
    onRowClick,
    onScroll,
    onScrolledTop,
    onScrolledBottom,
    children,
  }: BodyScrollProps & {
    class?: ClassValue
    rowClass?: (row: TData) => string | undefined
    cellClass?: (row: TData, columnId: string) => string | undefined
    /** A click on a row, not on a button, link or field in it. */
    onRowClick?: (row: TData, event: MouseEvent) => void
    /** The other rows (empty, loading), grouped rows and the row menu. */
    children?: Snippet
  } = $props()

  const context = useDataTable<TData>()
  const { table } = context
  const drag = getContext<RowDrag<TData> | undefined>(rowDragKey)
  const BodyRow = drag?.Row ?? DataTableBodyRow
  useBodyScroll(() => ({
    scrollThreshold,
    onScroll,
    onScrolledTop,
    onScrolledBottom,
  }))

  const rows = $derived(
    context.isReady && !context.isLoading
      ? withDragged(table.getRowModel().rows, drag?.dragged)
      : [],
  )
  const keys = $derived(uniqueKeys(rows.map(row => row.id)))

  function handleClick(event: MouseEvent) {
    const row = resolveRowFromClick(
      event.target as HTMLElement,
      table,
      event.currentTarget as HTMLElement,
    )
    if (row) onRowClick?.(row.original, event)
  }
</script>

<TableBody class={className} onclick={onRowClick && handleClick}>
  {#each rows as row, index (keys[index])}
    {#if context.groupedRows && row.getIsGrouped?.()}
      <DataTableGroupedRow {row} displayIndex={index} />
    {:else}
      <BodyRow
        {row}
        displayIndex={index}
        isClickable={!!onRowClick}
        class={rowClass?.(row.original)}
        {cellClass}
      />
      {#if row.getIsExpanded?.()}<DataTableExpandedRow {row} />{/if}
    {/if}
  {/each}
  {@render children?.()}
</TableBody>
