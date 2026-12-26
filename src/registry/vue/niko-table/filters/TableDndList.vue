<script setup lang="ts" generic="TItem">
/**
 * A list whose rows can be put in another order: by mouse, by touch, or by
 * keyboard (Space on a handle, the arrow keys, Space again).
 *
 * @example
 * <TableDndList v-model="items">
 *   <TableDndListItem v-for="(item, i) in items" :key="item.id" :row-id="item.id" :index="i">
 *     {{ item.name }} <TableDndListHandle />
 *   </TableDndListItem>
 * </TableDndList>
 */
import {
  DragDropProvider,
  type BeforeDragStartEvent,
  type DragEndEvent,
  type DragMoveEvent,
} from "@dnd-kit/vue"
import { isSortable } from "@dnd-kit/vue/sortable"
import { dndListPlugins } from "../lib/dnd-list"

const items = defineModel<TItem[]>({ required: true })

// By key, dnd-kit scrolls the page to the row. In a popover it gets the place
// wrong: the page jumps, and the popover with it. Put it back.
let pageTop = 0
const keepPageTop = () => {
  pageTop = document.documentElement.scrollTop
}
function restorePageTop({ operation }: BeforeDragStartEvent | DragMoveEvent) {
  if (operation.activatorEvent instanceof KeyboardEvent) {
    document.documentElement.scrollTop = pageTop
  }
}

function onDragEnd({ operation: { source }, canceled }: DragEndEvent) {
  if (canceled || !isSortable(source)) return
  const { initialIndex, index } = source
  if (initialIndex === index) return
  const next = [...items.value]
  next.splice(index, 0, ...next.splice(initialIndex, 1))
  items.value = next
}
</script>

<template>
  <div role="list" @keydown.capture="keepPageTop">
    <DragDropProvider
      :plugins="dndListPlugins"
      @before-drag-start="restorePageTop"
      @drag-move="restorePageTop"
      @drag-end="onDragEnd"
    >
      <slot />
    </DragDropProvider>
  </div>
</template>
