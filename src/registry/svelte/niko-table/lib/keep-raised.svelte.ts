import type { Sortable } from "@dnd-kit/dom/sortable"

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
