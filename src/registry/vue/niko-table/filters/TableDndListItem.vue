<script setup lang="ts">
/** A row of `TableDndList`. Put a `TableDndListHandle` in it to drag it by. */
import { provide, shallowRef, type ComponentPublicInstance } from "vue"
import { useSortable } from "@dnd-kit/vue/sortable"
import { dndHandleKey } from "../lib/dnd-list"

const props = defineProps<{
  /** Names the row in its list. It has to be the row's `key` too. */
  rowId: string
  /** Its place in the list, from 0. */
  index: number
}>()

const row = shallowRef<HTMLElement | null>(null)
const handle = shallowRef<HTMLElement | null>(null)
provide(dndHandleKey, el => {
  handle.value = ((el as ComponentPublicInstance | null)?.$el ??
    el) as HTMLElement | null
})
useSortable({
  id: () => props.rowId,
  index: () => props.index,
  element: row,
  handle,
})
</script>

<template>
  <div ref="row" role="listitem" tabindex="-1"><slot /></div>
</template>
