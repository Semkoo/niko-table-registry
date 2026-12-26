<script lang="ts" generics="TData extends RowData">
  /**
   * `DataTableBody` for long tables: only the rows in view are on the page. The
   * `DataTable` around it needs a height. Everything that goes in a
   * `DataTableBody` goes in here too.
   *
   * @example
   * <DataTable height={600}>
   *   <DataTableHeader />
   *   <DataTableVirtualizedBody onNearEnd={loadMore} />
   * </DataTable>
   */
  import { getContext, onMount, untrack, type Snippet } from "svelte"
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
  import { useRowVirtualizer } from "../hooks/use-row-virtualizer.svelte.js"
  import type { DataTableRow } from "../types.js"
  import DataTableBodyRow from "./data-table-body-row.svelte"
  import DataTableExpandedRow from "./data-table-expanded-row.svelte"
  import DataTableGroupedRow from "./data-table-grouped-row.svelte"

  let {
    class: className,
    estimateSize = 34,
    overscan = 10,
    fixedRowHeight = false,
    prefetchThreshold = 10,
    scrollThreshold = 50,
    rowClass,
    cellClass,
    onRowClick,
    onScroll,
    onScrolledTop,
    onScrolledBottom,
    onNearEnd,
    children,
  }: BodyScrollProps & {
    class?: ClassValue
    /** About how tall a row is, in pixels. Rows are measured once drawn. */
    estimateSize?: number
    /**
     * Rows drawn past each edge of the view. More cost speed on every scroll,
     * fewer can show a blank edge on a slow device.
     */
    overscan?: number
    /**
     * Every row is exactly `estimateSize` tall, so none is measured: the
     * smoothest scroll. Not for rows that open, groups, or text that wraps.
     */
    fixedRowHeight?: boolean
    /** How many rows before the last one `onNearEnd` comes. */
    prefetchThreshold?: number
    rowClass?: (row: TData) => string | undefined
    cellClass?: (row: TData, columnId: string) => string | undefined
    /** A click on a row, not on a button, link or field in it. */
    onRowClick?: (row: TData, event: MouseEvent) => void
    /** The last rows are near: load the next ones. Once for each length. */
    onNearEnd?: () => void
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

  // The row with the focus stays on the page out of view too: without it the
  // focus goes to the page, and the keys no longer scroll the table.
  let focusedId = $state<string>()
  const focusedIndex = $derived(
    focusedId === undefined ? -1 : rows.findIndex(row => row.id === focusedId),
  )
  // And so does a dragged row, which would go away with the drag.
  const draggedIndex = $derived(
    drag?.dragged ? rows.findIndex(row => row.id === drag.dragged?.id) : -1,
  )
  // Firefox and Safari say nothing when the row itself is removed.
  $effect(() => {
    if (focusedIndex < 0) focusedId = undefined
  })
  /** The row of this body that a node is in, or in what is open under it. */
  function keepRowOf(node: EventTarget | null, body: HTMLElement) {
    const row = [...body.children].find(child => child.contains(node as Node))
    const own = (row as HTMLElement | undefined)?.dataset.rowId
      ? row
      : row?.previousElementSibling
    focusedId = (own as HTMLElement | null | undefined)?.dataset.rowId
  }
  // With Tab, Svelte draws before the focus is at the next control: one in the
  // same row must keep it now.
  function handleBlur(event: FocusEvent & { currentTarget: HTMLElement }) {
    const { relatedTarget, target, currentTarget } = event
    // Only the window lost the focus, which comes back to the same place.
    if (!relatedTarget && document.activeElement === target) return
    keepRowOf(relatedTarget, currentTarget)
  }

  const virtual = useRowVirtualizer(
    () => context.scrollContainer,
    () => ({
      count: rows.length,
      estimateSize,
      overscan,
      isFixedHeight: fixedRowHeight,
      keep: [focusedIndex, draggedIndex].filter(index => index >= 0),
    }),
  )
  // The list can be shorter than when these places were worked out.
  const places = $derived(
    virtual.rows.items.filter(({ index }) => index < rows.length),
  )
  // The rows themselves, not an object for each: those would be new on every
  // scroll, and redraw all that is in them.
  const drawnRows = $derived(places.flatMap(({ index }) => rows[index] ?? []))
  const keys = $derived(uniqueKeys(drawnRows.map(row => row.id)))

  onMount(() => {
    context.registerRowScroller(virtual.scrollToIndex)
    return () => context.registerRowScroller(null)
  })

  // Rows are drawn and no width is set yet: take the ones the first rows give.
  $effect(() => {
    if (virtual.isReady && !context.layout.isFixed) untrack(context.fixColumns)
  })

  /** The row's height. Again when it moves in the list, opens or closes. */
  function measure(element: HTMLElement, row: DataTableRow<TData>) {
    void [rows, row.getIsExpanded?.()]
    // Not before the columns keep their width: text that wraps until then would
    // count as a tall row.
    if (fixedRowHeight || !context.layout.isFixed) return
    return untrack(() => virtual.measureRow(element))
  }

  // Again when rows came and the end is still near.
  const nearEndOf = $derived(
    virtual.isReady &&
      virtual.rows.lastInView >= rows.length - 1 - prefetchThreshold &&
      rows.length,
  )
  $effect(() => {
    if (nearEndOf) untrack(() => onNearEnd?.())
  })

  const isActive = (index = -1) => {
    const range = context.activeCell?.rowRange
    return !!range && index >= range.min && index <= range.max
  }

  function handleClick(event: MouseEvent) {
    const target = event.target as HTMLElement
    // Not a row of a table inside one of these rows.
    const body = target.closest("tr[data-row-id]")?.closest("tbody")
    if (body !== event.currentTarget) return
    const row = resolveRowFromClick(target, table)
    if (row) onRowClick?.(row.original, event)
  }
</script>

<!-- Rows that are left out, as one empty row. -->
{#snippet spacer(height: number)}
  {#if height > 0}
    <tr aria-hidden="true">
      <td
        colspan={context.layout.columns.size}
        style:height="{height}px"
        style:padding="0"
        style:border="none"
      ></td>
    </tr>
  {/if}
{/snippet}

<TableBody
  class={className}
  onclick={onRowClick && handleClick}
  onfocusin={event => keepRowOf(event.target, event.currentTarget)}
  onfocusout={handleBlur}
>
  {@render spacer(virtual.rows.before)}
  {#each drawnRows as row, i (keys[i])}
    <!-- Only next to a dragged row that is out of view. -->
    {@render spacer(places[i]?.gap ?? 0)}
    {#if context.groupedRows && row.getIsGrouped?.()}
      <DataTableGroupedRow
        {row}
        displayIndex={places[i]?.index ?? 0}
        {@attach element => measure(element, row)}
      />
    {:else}
      <BodyRow
        {row}
        displayIndex={places[i]?.index ?? 0}
        isClickable={!!onRowClick}
        data-active-row={isActive(places[i]?.index) ? "true" : undefined}
        class={rowClass?.(row.original)}
        {cellClass}
        {@attach element => measure(element, row)}
      />
      {#if row.getIsExpanded?.()}<DataTableExpandedRow {row} />{/if}
    {/if}
  {/each}
  {@render spacer(virtual.rows.after)}
  {@render children?.()}
</TableBody>
