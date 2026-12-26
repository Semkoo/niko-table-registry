import { onScopeDispose } from "vue"
import { useDataTable } from "../../lib/use-data-table"
import type { CellPosition } from "../types/grid-cell"

/** How near an edge of the table a drag scrolls it, in pixels. */
const EDGE = 36
/** Pixels per frame. */
const SPEED = 14

export interface GridDrag {
  /** Runs once a frame, with the last mouse event. */
  step: (event: MouseEvent) => void
  /** Runs when the button is let go, with that event. */
  end?: (event: MouseEvent) => void
}

/** The cell at a point of the window. */
export function cellAtPoint({ clientX, clientY }: MouseEvent) {
  return cellOfElement(document.elementFromPoint(clientX, clientY))
}

/** The cell an element is in. */
export function cellOfElement(
  element: Element | null,
): CellPosition | undefined {
  const cell = element?.closest<HTMLElement>("[data-cell]")
  const { cell: key, cellColumn: columnId } = cell?.dataset ?? {}
  if (!key || !columnId) return undefined
  // `rowId:columnId`, and both may have a ":" of their own.
  return { rowId: key.slice(0, -columnId.length - 1), columnId }
}

/**
 * A drag with the mouse: it follows the pointer until the button is let go, and
 * scrolls the table when the pointer is near its edge.
 */
export function useGridDrag() {
  const { scrollContainer } = useDataTable()
  let stop = () => {}
  onScopeDispose(() => stop())

  function scrollAtEdge({ clientX, clientY }: MouseEvent) {
    const box = scrollContainer.value
    if (!box) return
    const { top, right, bottom, left } = box.getBoundingClientRect()
    if (clientY < top + EDGE) box.scrollTop -= SPEED
    else if (clientY > bottom - EDGE) box.scrollTop += SPEED
    if (clientX < left + EDGE) box.scrollLeft -= SPEED
    else if (clientX > right - EDGE) box.scrollLeft += SPEED
  }

  return function startDrag({ step, end }: GridDrag) {
    stop()
    const listeners = new AbortController()
    const { signal } = listeners
    let frame = 0
    // Set by the first move: a click near an edge must not scroll.
    let last: MouseEvent | undefined

    const loop = () => {
      if (last) {
        scrollAtEdge(last)
        step(last)
      }
      frame = requestAnimationFrame(loop)
    }
    stop = () => {
      listeners.abort()
      cancelAnimationFrame(frame)
    }
    window.addEventListener(
      "mousemove",
      event => {
        last = event
      },
      { signal },
    )
    window.addEventListener(
      "mouseup",
      event => {
        stop()
        // A quick drag can end before the first frame.
        if (last) step(event)
        end?.(event)
      },
      { signal },
    )
    frame = requestAnimationFrame(loop)
  }
}
