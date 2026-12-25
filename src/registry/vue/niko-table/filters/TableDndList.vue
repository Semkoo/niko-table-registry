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
import { DragDropProvider, type DragEndEvent } from "@dnd-kit/vue"
import { isSortable } from "@dnd-kit/vue/sortable"
import { dndListPlugins } from "../lib/dnd-list"

const items = defineModel<TItem[]>({ required: true })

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
  <div role="list">
    <DragDropProvider :plugins="dndListPlugins" @drag-end="onDragEnd">
      <slot />
    </DragDropProvider>
  </div>
</template>
