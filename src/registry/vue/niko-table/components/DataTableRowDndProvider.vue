<script setup lang="ts" generic="TData extends RowData">
/**
 * Lets people drag the rows of the table in it into another order, by the
 * `DataTableRowDragHandle` in each row. For every kind of body.
 *
 * Not together with sorting: the table would put the rows back.
 *
 * @example
 * <DataTableRoot :data="tasks" :columns="columns">
 *   <template #drag-cell><DataTableRowDragHandle /></template>
 *   <DataTableRowDndProvider v-model="tasks">
 *     <DataTable><DataTableHeader /><DataTableBody /></DataTable>
 *   </DataTableRowDndProvider>
 * </DataTableRoot>
 */
import { provide, shallowRef } from "vue"
import type { RowData } from "@tanstack/vue-table"
import type { DragDropManagerInput } from "@dnd-kit/dom"
import { RestrictToVerticalAxis } from "@dnd-kit/abstract/modifiers"
import {
  DragDropProvider,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/vue"
import DataTableDraggableRow from "../core/DataTableDraggableRow.vue"
import { dndListPlugins, useTableDndManager } from "../lib/dnd-list"
import { moveItem, rowDragKey, withDragged, type RowDrag } from "../lib/drag"
import { useDataTable } from "../lib/use-data-table"

withDefaults(
  defineProps<{
    /** dnd-kit modifiers. Left out, a row moves up and down only. */
    modifiers?: DragDropManagerInput["modifiers"]
  }>(),
  { modifiers: () => [RestrictToVerticalAxis] },
)
/** The same array as the root's `data`. */
const data = defineModel<TData[]>({ required: true })
const emit = defineEmits<{
  /** After a drop: the new order, and which row took the place of which. */
  reorder: [data: TData[], move: { activeId: string; overId: string }]
}>()

const { table, scrollContainer } = useDataTable<TData>()
const { manager, sensors } = useTableDndManager(() => scrollContainer.value)

const dragged: RowDrag["dragged"] = shallowRef()
provide(rowDragKey, { Row: DataTableDraggableRow, dragged })

const rows = () => table.getRowModel().rows

function onDragOver({ operation: { source, target } }: DragOverEvent) {
  if (!source || !target || source.id === target.id) return
  const index = withDragged(rows(), dragged.value).findIndex(
    row => row.id === target.id,
  )
  if (index !== -1) dragged.value = { id: String(source.id), index }
}

function onDragEnd({ canceled }: DragEndEvent) {
  const move = dragged.value
  dragged.value = undefined
  if (canceled || !move) return
  const active = table.getCoreRowModel().rowsById[move.id]
  const over = rows()[move.index]
  if (!active || !over || active.id === over.id) return
  // Their places in `data`: on screen they differ, once filtered or paged.
  const from = data.value.indexOf(active.original)
  const to = data.value.indexOf(over.original)
  if (from === -1 || to === -1) return
  const next = moveItem(data.value, from, to)
  data.value = next
  emit("reorder", next, { activeId: active.id, overId: over.id })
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
