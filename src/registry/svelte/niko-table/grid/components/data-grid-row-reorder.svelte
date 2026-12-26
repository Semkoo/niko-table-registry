<script lang="ts">
  /**
   * Drag rows to another place. Put it inside `DataGrid`, and a grip in a cell of
   * your own that calls `useDataGridRowReorder().current?.startRowReorder`. It
   * moves the rows of your data, so leave the grip out while the table is sorted.
   * The drag needs a mouse: give the keyboard its own way, such as "Move up" in
   * the row menu.
   */
  import type { ClassValue } from "svelte/elements"
  import { cn } from "#lib/utils.js"
  import { useDataTable } from "../../hooks/use-data-table.svelte.js"
  import {
    provideGridFeature,
    useDataGridContext,
  } from "../hooks/use-data-grid-context.js"
  import { useGridDrag } from "../hooks/use-grid-drag.js"

  let {
    class: className,
  }: {
    /** For the line that shows where the row lands. */
    class?: ClassValue
  } = $props()

  const { grid } = useDataGridContext()
  const table = useDataTable()
  const startDrag = useGridDrag()

  interface DropPlace {
    rowId: string
    isAfter: boolean
    /** The line, in pixels of the window. */
    style: { top: string; left: string; width: string }
  }

  let draggingRowId = $state.raw<string | null>(null)
  let drop = $state.raw<DropPlace | null>(null)

  /** The place next to the nearest row, also when the pointer is on no row. */
  function dropPlaceAt(y: number): DropPlace | null {
    let nearest = Infinity
    let place: DropPlace | null = null
    const box = table.scrollContainer
    if (!box) return null
    // A wide row reaches out of the box it scrolls in.
    const { left, width } = box.getBoundingClientRect()
    for (const row of box.querySelectorAll<HTMLElement>("tr[data-row-id]")) {
      const { top, bottom } = row.getBoundingClientRect()
      const middle = (top + bottom) / 2
      const distance = Math.abs(y - middle)
      if (distance >= nearest) continue
      nearest = distance
      const isAfter = y >= middle
      place = {
        rowId: row.dataset.rowId ?? "",
        isAfter,
        style: {
          top: `${(isAfter ? bottom : top) - 1}px`,
          left: `${left}px`,
          width: `${width}px`,
        },
      }
    }
    return place
  }

  function moveRow(rowId: string, { rowId: targetId, isAfter }: DropPlace) {
    if (rowId === targetId) return
    grid.updateRows(rows => {
      const moved = rows.find(row => row.id === rowId)
      if (!moved) return rows
      const next = rows.filter(row => row !== moved)
      const target = next.findIndex(row => row.id === targetId)
      if (target < 0) return rows
      next.splice(isAfter ? target + 1 : target, 0, moved)
      return next
    })
  }

  provideGridFeature("rowReorder", {
    get draggingRowId() {
      return draggingRowId
    },
    startRowReorder(event, rowId) {
      if (event.button !== 0) return
      event.preventDefault()
      event.stopPropagation()
      draggingRowId = rowId
      startDrag({
        step({ clientY }) {
          drop = dropPlaceAt(clientY)
        },
        end() {
          if (drop) moveRow(rowId, drop)
          draggingRowId = null
          drop = null
        },
      })
    },
  })
</script>

{#if drop}
  <!-- On the page, so nothing around the table cuts it off or moves it. -->
  <div
    {@attach line => document.body.append(line)}
    aria-hidden="true"
    data-grid-drop-line
    class={cn(
      "pointer-events-none fixed z-50 h-0.5 rounded-full bg-primary",
      className,
    )}
    style:top={drop.style.top}
    style:left={drop.style.left}
    style:width={drop.style.width}
  ></div>
{/if}
