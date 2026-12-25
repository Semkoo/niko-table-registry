<script lang="ts" generics="TItem">
  /**
   * A list whose rows can be put in another order: by mouse, by touch, or by
   * keyboard (Space on a handle, the arrow keys, Space again).
   *
   * @example
   * <TableDndList bind:items>
   *   {#snippet children({ items })}
   *     {#each items as item, index (item.id)}
   *       <TableDndListItem rowId={item.id} {index}>
   *         {item.name} <TableDndListHandle />
   *       </TableDndListItem>
   *     {/each}
   *   {/snippet}
   * </TableDndList>
   */
  import type {
    BeforeDragStartEvent,
    DragEndEvent,
    DragMoveEvent,
    DragOverEvent,
    DragStartEvent,
  } from "@dnd-kit/dom"
  import { DragDropProvider } from "@dnd-kit/svelte"
  import { isSortable } from "@dnd-kit/svelte/sortable"
  import type { Snippet } from "svelte"
  import type { HTMLAttributes } from "svelte/elements"
  import { dndListPlugins } from "../lib/dnd-list.js"

  let {
    items = $bindable(),
    ref = $bindable(null),
    children,
    ...props
  }: Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
    items: TItem[]
    ref?: HTMLDivElement | null
    /** Draw these items: they are in the order shown during a drag. */
    children: Snippet<[{ items: TItem[] }]>
  } = $props()

  /** The dragged row: where it was, and where it is over. */
  let dragged = $state.raw<{ from: number; to: number }>()
  const shown = $derived.by(() => {
    if (!dragged || dragged.from === dragged.to) return items
    const next = [...items]
    next.splice(dragged.to, 0, ...next.splice(dragged.from, 1))
    return next
  })

  // By key, dnd-kit scrolls the page to the row. In a popover it gets the place
  // wrong: the page jumps, and the popover with it. Put it back.
  let pageTop = 0
  function onkeydowncapture(event: KeyboardEvent) {
    pageTop = document.documentElement.scrollTop
    // It put the row back. The popover around the list must not close too.
    if (event.key === "Escape" && dragged) event.stopPropagation()
  }
  function restorePageTop({ operation }: BeforeDragStartEvent | DragMoveEvent) {
    if (operation.activatorEvent instanceof KeyboardEvent) {
      document.documentElement.scrollTop = pageTop
    }
  }

  function onDragStart({ operation: { source } }: DragStartEvent) {
    if (isSortable(source)) dragged = { from: source.index, to: source.index }
  }
  function onDragOver({ operation: { target } }: DragOverEvent) {
    if (dragged && isSortable(target))
      dragged = { ...dragged, to: target.index }
  }
  function onDragEnd({ canceled }: DragEndEvent) {
    if (!canceled && shown !== items) items = shown
    dragged = undefined
  }
</script>

<div {...props} bind:this={ref} role="list" {onkeydowncapture}>
  <DragDropProvider
    plugins={dndListPlugins}
    onBeforeDragStart={restorePageTop}
    onDragMove={restorePageTop}
    {onDragStart}
    {onDragOver}
    {onDragEnd}
  >
    {@render children({ items: shown })}
  </DragDropProvider>
</div>
