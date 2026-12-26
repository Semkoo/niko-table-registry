<script lang="ts" generics="TData extends RowData">
  /**
   * The right-click menu of a table's rows. Nest it in any body, with the same
   * snippet your "…" button renders.
   *
   * There is one menu for the whole table, which opens for the row under the
   * pointer. So it costs nothing per row, and the bodies know nothing of it.
   *
   * @example
   * <DataTableBody>
   *   <DataTableRowContextMenuSlot enabledFor={(order: Order) => !order.isLocked}>
   *     {@render rowMenu()}
   *   </DataTableRowContextMenuSlot>
   * </DataTableBody>
   */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { on } from "svelte/events"
  import type { RowData } from "@tanstack/svelte-table"
  import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuPortal,
    ContextMenuTrigger,
  } from "#lib/components/ui/context-menu/index.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import DataTableRowMenuScope from "./data-table-row-menu-scope.svelte"

  let {
    class: className,
    enabledFor,
    children,
  }: {
    /** For the menu. */
    class?: ClassValue
    /**
     * `false` leaves that row the browser's own menu. For no menu at all, do
     * not render this component.
     */
    enabledFor?: (row: TData) => boolean
    children?: Snippet
  } = $props()

  /** How long to hold a finger on a row, as in every other context menu. */
  const LONG_PRESS_MS = 700
  /** A finger that moves further is scrolling. */
  const LONG_PRESS_SLACK = 10

  const context = useDataTable<TData>()

  let trigger = $state<HTMLElement | null>(null)
  let isOpen = $state(false)
  let rowId = $state("")
  // By id, so an open menu follows new data for its row.
  const row = $derived(context.table.getRowModel().rowsById[rowId])
  $effect(() => {
    if (!row) isOpen = false
  })

  function openFor(event: MouseEvent) {
    // A menu inside the row has taken it.
    if (event.defaultPrevented || !(event.target instanceof Element)) return
    const element = event.target.closest<HTMLElement>("tr[data-row-id]")
    // Not a row of a table inside one of these rows.
    const box = element?.closest('[data-slot="table-container"]')
    if (!element || box !== context.scrollContainer) return
    const id = element.dataset.rowId ?? ""
    const next = context.table.getRowModel().rowsById[id]
    if (!next || next.getIsGrouped?.()) return
    if (enabledFor && !enabledFor(next.original)) return

    event.preventDefault()
    rowId = id
    // The menu opens where its trigger is right-clicked, so hand it the event.
    trigger?.dispatchEvent(
      new MouseEvent("contextmenu", {
        clientX: event.clientX,
        clientY: event.clientY,
        // Svelte listens at the top of the page.
        bubbles: true,
        cancelable: true,
      }),
    )
  }

  $effect(() => {
    const box = context.scrollContainer
    if (!box) return
    let press: { timer: number; x: number; y: number } | undefined
    const cancel = () => {
      window.clearTimeout(press?.timer)
      press = undefined
    }
    // `on`, not `addEventListener`: that would run before the handlers of the
    // cells, which could no longer keep the event to themselves.
    const stops = [
      on(box, "contextmenu", event => {
        cancel()
        openFor(event)
      }),
      // iOS sends no `contextmenu` event.
      on(box, "pointerdown", event => {
        cancel()
        if (event.pointerType === "mouse") return
        const timer = window.setTimeout(() => openFor(event), LONG_PRESS_MS)
        press = { timer, x: event.clientX, y: event.clientY }
      }),
      on(box, "pointermove", event => {
        if (!press) return
        const { x, y } = press
        const moved = Math.hypot(event.clientX - x, event.clientY - y)
        if (moved > LONG_PRESS_SLACK) cancel()
      }),
      on(box, "pointerup", cancel),
      on(box, "pointercancel", cancel),
      on(box, "pointerleave", cancel),
      cancel,
    ]
    return () => stops.forEach(stop => stop())
  })

  // Set on the row itself: were it row state, each row would redraw to read it.
  $effect(() => {
    if (!isOpen) return
    const element = context.scrollContainer?.querySelector(
      `tr[data-row-id="${CSS.escape(rowId)}"]`,
    )
    element?.setAttribute("data-context-menu-open", "")
    return () => element?.removeAttribute("data-context-menu-open")
  })
</script>

<!-- Outside the table: a <tbody> holds rows only. -->
<ContextMenuPortal>
  <ContextMenu bind:open={isOpen}>
    <ContextMenuTrigger bind:ref={trigger}>
      {#snippet child({ props })}<span {...props} hidden></span>{/snippet}
    </ContextMenuTrigger>
    <ContextMenuContent class={className}>
      {#if row}
        <DataTableRowMenuScope row={row.original} surface="context">
          {@render children?.()}
        </DataTableRowMenuScope>
      {/if}
    </ContextMenuContent>
  </ContextMenu>
</ContextMenuPortal>
