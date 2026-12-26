<script setup lang="ts">
/**
 * Lets people drag the headers of the table in it, to put the columns in
 * another order. For every kind of body. The order is the root's
 * `v-model:column-order`. Pinned columns stay where they are.
 *
 * @example
 * <DataTableRoot v-model:column-order="columnOrder" :data="data" :columns="columns">
 *   <DataTableColumnDndProvider>
 *     <DataTable><DataTableHeader /><DataTableBody /></DataTable>
 *   </DataTableColumnDndProvider>
 * </DataTableRoot>
 */
import { provide } from "vue"
import type { DragDropManagerInput } from "@dnd-kit/dom"
import { RestrictToHorizontalAxis } from "@dnd-kit/abstract/modifiers"
import {
  DragDropProvider,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/vue"
import DataTableDraggableHead from "../core/DataTableDraggableHead.vue"
import { dndListPlugins, useTableDndManager } from "../lib/dnd-list"
import { dragHeadKey, moveItem } from "../lib/drag"
import { useDataTable } from "../lib/use-data-table"

withDefaults(
  defineProps<{
    /** dnd-kit modifiers. Left out, a header moves sideways only. */
    modifiers?: DragDropManagerInput["modifiers"]
  }>(),
  { modifiers: () => [RestrictToHorizontalAxis] },
)

const { table, columnDrag, scrollContainer } = useDataTable()
const { manager, sensors } = useTableDndManager(() => scrollContainer.value)
provide(dragHeadKey, DataTableDraggableHead)

function onDragOver({ operation: { source, target } }: DragOverEvent) {
  if (!source || !target || source.id === target.id) return
  // Every column, in the order now: also those `columnOrder` leaves out.
  const columns = table.getAllLeafColumns()
  const from = columns.findIndex(({ id }) => id === source.id)
  const to = columns.findIndex(({ id }) => id === target.id)
  // Pinned columns stay where they are pinned.
  if (from === -1 || to === -1 || columns[to]?.getIsPinned?.()) return
  columnDrag.value = moveItem(
    columns.map(({ id }) => id),
    from,
    to,
  )
}

function onDragEnd({ canceled }: DragEndEvent) {
  const order = columnDrag.value
  columnDrag.value = undefined
  if (!canceled && order) table.setColumnOrder(order)
}
</script>

<template>
  <DragDropProvider
    :manager="manager"
    :plugins="dndListPlugins"
    :sensors="sensors"
    :modifiers="modifiers"
    @drag-over="onDragOver"
    @drag-end="onDragEnd"
  >
    <slot />
  </DragDropProvider>
</template>
