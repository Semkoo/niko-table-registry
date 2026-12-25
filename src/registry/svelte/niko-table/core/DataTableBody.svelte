<script lang="ts" generics="TData extends RowData">
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import type { RowData } from "@tanstack/svelte-table"
  import { TableBody } from "#lib/components/ui/table/index.js"
  import { resolveRowFromClick } from "../lib/row-click.js"
  import {
    useBodyScroll,
    type BodyScrollProps,
  } from "../lib/use-body-scroll.svelte.js"
  import { useDataTable } from "../lib/use-data-table.svelte.js"
  import DataTableBodyRow from "./DataTableBodyRow.svelte"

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
    /** The other rows: empty, loading. */
    children?: Snippet
  } = $props()

  const context = useDataTable<TData>()
  const { table } = context
  useBodyScroll(() => ({
    scrollThreshold,
    onScroll,
    onScrolledTop,
    onScrolledBottom,
  }))

  const rows = $derived(
    context.isReady && !context.isLoading ? table.getRowModel().rows : [],
  )

  function handleClick(event: MouseEvent) {
    const row = resolveRowFromClick(event.target as HTMLElement, table)
    if (row) onRowClick?.(row.original, event)
  }
</script>

<TableBody class={className} onclick={onRowClick && handleClick}>
  {#each rows as row, index (row.id)}
    <DataTableBodyRow
      {row}
      displayIndex={index}
      isClickable={!!onRowClick}
      class={rowClass?.(row.original)}
      {cellClass}
    />
  {/each}
  {@render children?.()}
</TableBody>
