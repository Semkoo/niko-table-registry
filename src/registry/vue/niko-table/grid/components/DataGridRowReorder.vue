<script setup lang="ts">
/**
 * Drag rows to another place. Put it inside `DataGrid`, and a grip in a cell of
 * your own that calls `useDataGridRowReorder()?.startRowReorder`. It moves the
 * rows of your data, so leave the grip out while the table is sorted. The drag
 * needs a mouse: give the keyboard its own way, such as "Move up" in the row
 * menu.
 */
import { shallowRef, type HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"
import { useDataTable } from "../../lib/use-data-table"
import {
  provideGridFeature,
  useDataGridContext,
} from "../lib/use-data-grid-context"
import { useGridDrag } from "../lib/use-grid-drag"

const props = defineProps<{
  /** For the line that shows where the row lands. */
  class?: HTMLAttributes["class"]
}>()

const { grid } = useDataGridContext()
const { scrollContainer } = useDataTable()
const startDrag = useGridDrag()

interface DropPlace {
  rowId: string
  isAfter: boolean
  /** The line, in pixels of the window. */
  style: { top: string; left: string; width: string }
}

const draggingRowId = shallowRef<string | null>(null)
const drop = shallowRef<DropPlace | null>(null)

/** The place next to the nearest row, also when the pointer is on no row. */
function dropPlaceAt(y: number): DropPlace | null {
  let nearest = Infinity
  let place: DropPlace | null = null
  const rows =
    scrollContainer.value?.querySelectorAll<HTMLElement>("tr[data-row-id]")
  for (const row of rows ?? []) {
    const { top, bottom, left, width } = row.getBoundingClientRect()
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
    const from = rows.findIndex(row => row.id === rowId)
    const moved = rows[from]
    if (!moved) return rows
    const next = rows.toSpliced(from, 1)
    const target = next.findIndex(row => row.id === targetId)
    if (target < 0) return rows
    return next.toSpliced(isAfter ? target + 1 : target, 0, moved)
  })
}

provideGridFeature("rowReorder", {
  draggingRowId,
  startRowReorder(event, rowId) {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    draggingRowId.value = rowId
    startDrag({
      step({ clientY }) {
        drop.value = dropPlaceAt(clientY)
      },
      end() {
        if (drop.value) moveRow(rowId, drop.value)
        draggingRowId.value = null
        drop.value = null
      },
    })
  },
})
</script>

<template>
  <!-- On the page, so the table does not cut it off. -->
  <Teleport v-if="drop" to="body">
    <div
      aria-hidden="true"
      data-grid-drop-line
      :class="
        cn(
          'pointer-events-none fixed z-50 h-0.5 rounded-full bg-primary',
          props.class,
        )
      "
      :style="drop.style"
    />
  </Teleport>
</template>
