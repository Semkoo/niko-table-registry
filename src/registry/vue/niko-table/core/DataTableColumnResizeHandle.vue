<script setup lang="ts">
/**
 * The grip on a header's edge. Drag it, move it with the arrow keys (Shift for
 * bigger steps), or fit the column with a double-click or Enter.
 */
import { computed, onBeforeUnmount, ref } from "vue"
import type { RowData } from "@tanstack/vue-table"
import { autosizeColumn, sizeLimits } from "../lib/autosize-column"
import { useDataTable } from "../lib/use-data-table"
import type { DataTableHeader } from "../types"

const props = defineProps<{
  header: DataTableHeader<RowData>
  /**
   * This column takes the width the others leave. The table has no size for it
   * to drag, so it starts from the width on screen; once dragged it keeps its
   * own width, and the next column fills.
   */
  isFlex?: boolean
}>()

const STEP = 8
const LARGE_STEP = 40

const { table, flexResize } = useDataTable()

const limits = computed(() => sizeLimits(props.header))
// Computed, so the other handles do not redraw while one is dragged.
const isResizing = computed(
  () =>
    props.header.column.getIsResizing() ||
    flexResize.value?.columnId === props.header.column.id,
)

const setSize = (next: (size: number | undefined) => number) =>
  table.setColumnSizing(sizes => {
    const { id } = props.header.column
    const { min, max } = limits.value
    return { ...sizes, [id]: Math.min(Math.max(next(sizes[id]), min), max) }
  })

const renderedWidth = (handle: Element) =>
  handle.closest("[data-col-id]")?.getBoundingClientRect().width ?? 0

// A column nobody has resized can be wider on screen than its size says, so a
// screen reader gets the width on screen.
const focusedWidth = ref<number>()
const valueNow = computed(() => {
  const { column } = props.header
  const isSized = table.atoms.columnSizing?.get()[column.id] !== undefined
  return Math.round(
    isSized ? column.getSize() : (focusedWidth.value ?? column.getSize()),
  )
})

function startResize(event: MouseEvent | TouchEvent) {
  if (!props.isFlex) props.header.getResizeHandler()(event)
}

let stopFlexResize = () => {}
onBeforeUnmount(() => stopFlexResize())

function startFlexResize(event: PointerEvent) {
  if (!props.isFlex) return
  event.preventDefault()
  stopFlexResize()
  const columnId = props.header.column.id
  const startX = event.clientX
  const startWidth = renderedWidth(event.currentTarget as Element)
  const listeners = new AbortController()
  const { signal } = listeners

  stopFlexResize = () => {
    listeners.abort()
    flexResize.value = undefined
    stopFlexResize = () => {}
  }
  flexResize.value = { columnId, offset: 0 }
  window.addEventListener(
    "pointermove",
    ({ clientX }) => {
      flexResize.value = { columnId, offset: clientX - startX }
    },
    { signal },
  )
  window.addEventListener(
    "pointerup",
    ({ clientX }) => {
      setSize(() => startWidth + clientX - startX)
      stopFlexResize()
    },
    { signal },
  )
  // The browser took the gesture, to scroll: nothing changes.
  window.addEventListener("pointercancel", () => stopFlexResize(), { signal })
}

function handleKeydown(event: KeyboardEvent) {
  const handle = event.currentTarget as Element
  if (event.key === "Enter") autosizeColumn(props.header, handle)
  else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    const step = event.shiftKey ? LARGE_STEP : STEP
    setSize(
      size =>
        (size ??
          (props.isFlex
            ? renderedWidth(handle)
            : props.header.column.getSize())) +
        (event.key === "ArrowLeft" ? -step : step),
    )
  } else return
  event.preventDefault()
}
</script>

<template>
  <!-- `stop`: a header that can be dragged to reorder must not start with it. -->
  <div
    data-slot="column-resize-handle"
    role="separator"
    aria-orientation="vertical"
    aria-label="Resize column (arrow keys, or double-click to fit)"
    :aria-valuenow="valueNow"
    :aria-valuemin="limits.min"
    :aria-valuemax="Math.max(limits.max, valueNow)"
    tabindex="0"
    class="group/resize absolute top-0 right-0 z-10 flex h-full w-2 cursor-col-resize touch-none justify-end outline-none select-none"
    @focus="focusedWidth = renderedWidth($event.currentTarget as Element)"
    @blur="focusedWidth = undefined"
    @mousedown.stop="startResize"
    @touchstart.stop="startResize"
    @pointerdown.stop="startFlexResize"
    @click.stop
    @dblclick="autosizeColumn(header, $event.currentTarget as Element)"
    @keydown="handleKeydown"
  >
    <div
      :class="[
        'rounded transition-all group-hover/resize:my-0 group-hover/resize:w-0.5 group-hover/resize:bg-primary group-hover/resize:opacity-100 group-focus-visible/resize:my-0 group-focus-visible/resize:w-0.5 group-focus-visible/resize:bg-primary group-focus-visible/resize:opacity-100',
        isResizing ? 'w-0.5 bg-primary' : 'my-1.5 w-px bg-border opacity-0',
      ]"
    />
  </div>
</template>
