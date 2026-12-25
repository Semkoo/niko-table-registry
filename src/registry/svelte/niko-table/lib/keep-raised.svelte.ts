import type { Sortable } from "@dnd-kit/dom/sortable"
import { getDragDropManager } from "@dnd-kit/svelte"
import { onDestroy } from "svelte"

/**
 * Keeps the dragged element in view. dnd-kit shows it as a popover, and the
 * browser closes a popover that moves in the page, as this one does each time it
 * takes another place. Closed, it has no size, and the next arrow key goes wrong.
 */
export function keepRaised(sortable: Sortable, index: () => number) {
  $effect(() => {
    index()
    // Not `element`: during a drag that is the placeholder.
    const { source } = sortable
    if (
      source instanceof HTMLElement &&
      source.hasAttribute("popover") &&
      !source.matches(":popover-open")
    ) {
      source.showPopover()
    }
  })
}

/**
 * Ends the drag of a row or column that goes away: there is nothing left to
 * drop, and dnd-kit would keep the page's keys. Call it before `createSortable`,
 * which takes the element out of the drag.
 */
export function cancelWhenGone(id: () => string) {
  const manager = getDragDropManager()
  onDestroy(() => {
    if (manager?.dragOperation.source?.id === id())
      void manager.actions.stop({ canceled: true })
  })
}
