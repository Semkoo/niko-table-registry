<script setup lang="ts">
/**
 * A `TableHead` to drag to another place among the columns. Not while it is
 * pinned: the pinned columns have an order of their own.
 */
import {
  computed,
  shallowRef,
  useTemplateRef,
  type ComponentPublicInstance,
} from "vue"
import { SortableKeyboardPlugin } from "@dnd-kit/dom/sortable"
import { useSortable } from "@dnd-kit/vue/sortable"
import { TableHead } from "@/components/ui/table"
import { pastTheMiddle } from "../lib/dnd-collision"
import { useDataTable } from "../lib/use-data-table"

const props = defineProps<{ dataColId: string }>()
const { table, layout } = useDataTable()

const head = shallowRef<ComponentPublicInstance | null>(null)
const content = useTemplateRef("content")
const isFixed = computed(
  () => !!table.getColumn(props.dataColId)?.getIsPinned?.(),
)
const index = computed(() =>
  [...layout.value.columns.keys()].indexOf(props.dataColId),
)
useSortable({
  id: () => props.dataColId,
  index,
  // What moves is the content. Firefox and Safari put an empty cell in the place
  // of a cell that leaves its row, which shifts every column.
  element: () => (isFixed.value ? null : content.value),
  handle: () => (isFixed.value ? null : head.value),
  target: () => (isFixed.value ? null : head.value),
  // A getter: dnd-kit calls any function it is given here.
  collisionDetector: () => pastTheMiddle("x"),
  // Not the one that moves the elements by itself: the table draws the new order.
  plugins: [SortableKeyboardPlugin],
})
</script>

<!-- `role`: dnd-kit would make it a button, and a button names no column. -->
<template>
  <TableHead
    ref="head"
    role="columnheader"
    :data-col-id="dataColId"
    :tabindex="isFixed ? undefined : 0"
    :aria-roledescription="isFixed ? undefined : 'draggable'"
    :class="[
      'whitespace-nowrap',
      !isFixed &&
        'cursor-grab focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset',
    ]"
  >
    <!-- As large as the head, over its padding. -->
    <div
      ref="content"
      class="-mx-2 min-h-10 content-center px-2 has-[[role=checkbox]]:mr-0 has-[[role=checkbox]]:pr-0 data-dnd-dragging:bg-muted data-dnd-dragging:opacity-80"
    >
      <slot />
    </div>
  </TableHead>
</template>
