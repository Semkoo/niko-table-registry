<script setup lang="ts">
/** Where the edge of the column being dragged will go. */
import { computed } from "vue"
import { useDataTable } from "../lib/use-data-table"

const { table, scrollContainer, flexResize } = useDataTable()

const drag = computed(() => {
  if (flexResize.value) return flexResize.value
  const resizing = table.atoms.columnResizing?.get()
  return resizing?.isResizingColumn
    ? { columnId: resizing.isResizingColumn, offset: resizing.deltaOffset ?? 0 }
    : undefined
})

const style = computed(() => {
  const box = scrollContainer.value
  if (!drag.value || !box) return undefined
  const id = CSS.escape(drag.value.columnId)
  const header = box.querySelector(`thead [data-col-id="${id}"]`)
  if (!header) return undefined
  const left =
    header.getBoundingClientRect().right -
    box.getBoundingClientRect().left +
    box.scrollLeft +
    drag.value.offset
  return { left: `${left}px`, height: `${box.scrollHeight}px` }
})
</script>

<template>
  <div
    v-if="style"
    aria-hidden="true"
    data-slot="column-resize-preview"
    class="pointer-events-none absolute top-0 z-40 w-px bg-primary"
    :style="style"
  />
</template>
