import { untrack } from "svelte"
import { useDataTable } from "../../hooks/use-data-table.svelte.js"
import type { GridRow } from "../types/grid-cell.js"
import type { DataGridState } from "./use-data-grid.svelte.js"
import type { GridDisplay } from "./use-grid-selection.svelte.js"

/** Keeps the active cell in view when it moves. */
export function useGridScroll<TRow extends GridRow>(
  grid: DataGridState<TRow>,
  display: GridDisplay<TRow>,
) {
  const table = useDataTable()
  // The place of the row, not the rows: an edit saved while the active cell is
  // scrolled away must not scroll back to it.
  const index = $derived(
    grid.focusedCell && display.displayIndexOf(grid.focusedCell.rowId),
  )

  $effect(() => {
    const cell = grid.focusedCell
    if (!cell || typeof index !== "number") return
    untrack(() => table.scrollRowIntoView(index, { align: "auto" }))
    // By the next frame a virtual body has drawn the row, and the cell can be
    // measured: pinned columns and the header cover part of the box.
    const frame = requestAnimationFrame(() => {
      const box = table.scrollContainer
      const key = `${cell.rowId}:${cell.columnId}`.replace(/["\\]/g, "\\$&")
      const element = box?.querySelector(`[data-cell="${key}"]`)
      if (box && element) scrollClearOfEdges(box, element)
    })
    return () => cancelAnimationFrame(frame)
  })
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
