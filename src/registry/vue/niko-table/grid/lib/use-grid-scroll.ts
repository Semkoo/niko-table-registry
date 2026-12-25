import { onScopeDispose, watch } from "vue"
import { useDataTable } from "../../lib/use-data-table"
import type { GridRow } from "../types/grid-cell"
import type { GridDisplay } from "./use-grid-selection"

/** Keeps the active cell in view when it moves. */
export function useGridScroll<TRow extends GridRow>({
  grid,
  displayIndexOf,
}: GridDisplay<TRow>) {
  const { scrollContainer, scrollRowIntoView } = useDataTable()
  let frame = 0
  onScopeDispose(() => frame && cancelAnimationFrame(frame))

  // The place of the row, not the rows: an edit saved while the active cell is
  // scrolled away must not scroll back to it.
  watch(
    [
      () => grid.focusedCell,
      () => grid.focusedCell && displayIndexOf(grid.focusedCell.rowId),
    ],
    ([cell, index]) => {
      cancelAnimationFrame(frame)
      if (!cell || typeof index !== "number") return
      scrollRowIntoView(index, { align: "auto" })
      // By the next frame a virtual body has drawn the row, and the cell can be
      // measured: pinned columns and the header cover part of the box.
      frame = requestAnimationFrame(() => {
        const box = scrollContainer.value
        const key = `${cell.rowId}:${cell.columnId}`.replace(/["\\]/g, "\\$&")
        const element = box?.querySelector(`[data-cell="${key}"]`)
        if (box && element) scrollClearOfEdges(box, element)
      })
    },
    { flush: "post" },
  )
}

function scrollClearOfEdges(box: HTMLElement, element: Element) {
  const outer = box.getBoundingClientRect()
  const cell = element.getBoundingClientRect()
  const own = element.closest("td")

  let { left, right } = outer
  for (const td of own?.parentElement?.querySelectorAll("td") ?? []) {
    // A pinned active cell is in view already.
    if (td === own) continue
    const style = getComputedStyle(td)
    if (style.position !== "sticky") continue
    const rect = td.getBoundingClientRect()
    if (style.left !== "auto") left = Math.max(left, rect.right)
    if (style.right !== "auto") right = Math.min(right, rect.left)
  }
  if (cell.left < left) box.scrollLeft -= left - cell.left
  else if (cell.right > right) box.scrollLeft += cell.right - right

  const header = box.querySelector("thead")?.getBoundingClientRect().height ?? 0
  const top = outer.top + header
  if (cell.top < top) box.scrollTop -= top - cell.top
  else if (cell.bottom > outer.bottom) {
    box.scrollTop += cell.bottom - outer.bottom
  }
}
