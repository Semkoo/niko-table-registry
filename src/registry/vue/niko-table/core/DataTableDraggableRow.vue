<script setup lang="ts">
/** A `DataTableBodyRow` to drag by the `DataTableRowDragHandle` in it. */
import {
  onBeforeMount,
  provide,
  shallowRef,
  watch,
  type ComponentPublicInstance,
} from "vue"
import { SortableKeyboardPlugin } from "@dnd-kit/dom/sortable"
import { useSortable } from "@dnd-kit/vue/sortable"
import { pastTheMiddle } from "../lib/dnd-collision"
import { dndHandleKey } from "../lib/dnd-list"
import type { BodyRowProps } from "../lib/drag"
import { useDataTable } from "../lib/use-data-table"
import DataTableBodyRow from "./DataTableBodyRow.vue"

const props = defineProps<BodyRowProps>()
const { scrollContainer } = useDataTable()

const row = shallowRef<ComponentPublicInstance | null>(null)
const handle = shallowRef<HTMLElement | null>(null)
/**
 * Stands in while the row has no handle, on no page. With none at all, dnd-kit
 * makes a button of the whole row.
 */
let noHandle: HTMLElement | null = null
onBeforeMount(() => {
  handle.value = noHandle = document.createElement("span")
})
provide(dndHandleKey, el => {
  handle.value = ((el as ComponentPublicInstance | null)?.$el ??
    el ??
    noHandle) as HTMLElement | null
})
const { isDragSource } = useSortable({
  id: () => props.row.id,
  index: () => props.displayIndex,
  element: row,
  handle,
  disabled: () => ({ draggable: handle.value === noHandle, droppable: false }),
  // A getter: dnd-kit calls any function it is given here.
  collisionDetector: () => pastTheMiddle("y"),
  // Not the one that moves the elements by itself: the body draws the new order.
  plugins: [SortableKeyboardPlugin],
})

// dnd-kit takes the dragged row out of the table, so it draws over everything.
// Cut off what the table's box would hide, and hold the pinned cells in place.
const dragStyle = shallowRef<Record<string, string>>()
watch(isDragSource, isDragged => {
  const box = scrollContainer.value?.getBoundingClientRect()
  const own = (
    row.value?.$el as HTMLElement | undefined
  )?.getBoundingClientRect()
  if (!isDragged || !box || !own) {
    dragStyle.value = undefined
    return
  }
  const [start, end] = [box.left - own.left, box.right - own.right]
  dragStyle.value = {
    clipPath: `inset(0 ${-end}px 0 ${start}px)`,
    "--pin-start": `${start}px`,
    "--pin-end": `${end}px`,
  }
})
</script>

<template>
  <DataTableBodyRow
    v-bind="props"
    ref="row"
    :style="dragStyle"
    class="data-dnd-dragging:bg-muted data-dnd-dragging:opacity-80"
  />
</template>

<style>
tr[data-row-id][data-dnd-dragging] {
  display: table;
  table-layout: fixed;
  > td[style*="sticky"] {
    position: relative !important;
    &[style*="left:"] {
      left: var(--pin-start) !important;
    }
    &[style*="right:"] {
      right: auto !important;
      left: var(--pin-end) !important;
    }
  }
}
</style>
