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
  import {
    DragDropManager,
    type DragEndEvent,
    type DragOverEvent,
    type DragStartEvent,
  } from "@dnd-kit/dom"
  import { DragDropProvider } from "@dnd-kit/svelte"
  import { isSortable } from "@dnd-kit/svelte/sortable"
  import { onDestroy, untrack, type Snippet } from "svelte"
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

  // Made here and not by the provider, which gives the plugins their options
  // when it is too late for what they read out.
  const manager = new DragDropManager({ plugins: dndListPlugins })
  onDestroy(() => {
    manager.destroy()
    releasePage()
  })

  // The rows changed: one was removed, or the page set them. The places of a
  // drag are no longer true. After a drop there is none left to stop.
  $effect.pre(() => {
    void items
    untrack(() => void manager.actions.stop({ canceled: true }))
  })

  // By key, dnd-kit scrolls the page to the row and then measures it. In a
  // popover it gets the place wrong: the page jumps, and the row lands in the
  // wrong place. The browser knows better, so it does the scrolling.
  function holdPage() {
    Object.defineProperty(document.documentElement, "scrollTop", {
      configurable: true,
      get: () => window.scrollY,
      set: () =>
        ref
          ?.querySelector("[data-dnd-placeholder]")
          ?.scrollIntoView({ block: "nearest" }),
    })
  }
  function releasePage() {
    if (typeof document === "undefined") return
    Reflect.deleteProperty(document.documentElement, "scrollTop")
  }
  function onkeydowncapture({ target }: KeyboardEvent) {
    const { registry, dragOperation } = manager
    if (!dragOperation.status.idle) return
    if (![...registry.draggables].some(row => row.handle === target)) return
    holdPage()
    // After the handle had the key.
    setTimeout(() => dragOperation.status.idle && releasePage())
  }

  /** Escape puts the row back, and must not close a popover around the list. */
  function cancel(event: KeyboardEvent) {
    if (event.key !== "Escape" || manager.dragOperation.status.idle) return
    event.stopPropagation()
    void manager.actions.stop({ event, canceled: true })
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
    releasePage()
  }
</script>

<!-- On the document: the browser takes the focus off a row that moves. -->
<svelte:document onkeydowncapture={cancel} />

<div {...props} bind:this={ref} role="list" {onkeydowncapture}>
  <DragDropProvider
    {manager}
    plugins={dndListPlugins}
    {onDragStart}
    {onDragOver}
    {onDragEnd}
  >
    {@render children({ items: shown })}
  </DragDropProvider>
</div>
