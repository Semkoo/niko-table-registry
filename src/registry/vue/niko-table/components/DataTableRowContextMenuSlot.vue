<script setup lang="ts" generic="TData extends RowData">
/**
 * The right-click menu of a table's rows. Nest it in any body, with the same
 * row menu component your "…" button opens.
 *
 * There is one menu for the whole table, which opens for the row under the
 * pointer. So it costs nothing per row, and the bodies know nothing of it.
 *
 * @example
 * <DataTableBody>
 *   <DataTableRowContextMenuSlot :enabled-for="order => !order.isLocked">
 *     <OrderRowMenu @edit="edit" />
 *   </DataTableRowContextMenuSlot>
 * </DataTableBody>
 */
import { computed, onMounted, shallowRef, useTemplateRef, watch } from "vue"
import { onLongPress, useEventListener } from "@vueuse/core"
import type { RowData } from "@tanstack/vue-table"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import { useDataTable } from "../lib/use-data-table"
import DataTableRowMenuScope from "./DataTableRowMenuScope.vue"

const props = defineProps<{
  /**
   * `false` leaves that row the browser's own menu. For no menu at all, do not
   * render this component.
   */
  enabledFor?(row: TData): boolean
}>()

/** How long to hold a finger on a row, as in every other context menu. */
const LONG_PRESS_MS = 700

const { table, scrollContainer } = useDataTable<TData>()

const isMounted = shallowRef(false)
onMounted(() => {
  isMounted.value = true
})

const trigger = useTemplateRef<HTMLElement>("trigger")
const isOpen = shallowRef(false)
const rowId = shallowRef("")
// By id, so an open menu follows new data for its row.
const row = computed(() => table.getRowModel().rowsById[rowId.value])
watch(row, current => {
  if (!current) isOpen.value = false
})

function openFor(event: MouseEvent) {
  // A menu inside the row has taken it.
  if (event.defaultPrevented || !(event.target instanceof Element)) return
  const element = event.target.closest<HTMLElement>("tr[data-row-id]")
  // Not a row of a table inside one of these rows.
  const box = element?.closest('[data-slot="table-container"]')
  if (!element || box !== scrollContainer.value) return
  const id = element.dataset.rowId ?? ""
  const next = table.getRowModel().rowsById[id]
  if (!next || next.getIsGrouped?.()) return
  if (props.enabledFor && !props.enabledFor(next.original)) return

  event.preventDefault()
  rowId.value = id
  // The menu opens where its trigger is right-clicked, so hand it the event.
  trigger.value?.dispatchEvent(
    new MouseEvent("contextmenu", {
      clientX: event.clientX,
      clientY: event.clientY,
      cancelable: true,
    }),
  )
}

useEventListener(scrollContainer, "contextmenu", openFor)
// iOS sends no `contextmenu` event.
onLongPress(
  scrollContainer,
  event => {
    if (event.pointerType !== "mouse") openFor(event)
  },
  { delay: LONG_PRESS_MS },
)

// Set on the row itself: were it row state, each row would redraw to read it.
watch([isOpen, rowId], ([open, id], _, onStop) => {
  if (!open) return
  const element = scrollContainer.value?.querySelector(
    `tr[data-row-id="${CSS.escape(id)}"]`,
  )
  element?.setAttribute("data-context-menu-open", "")
  onStop(() => element?.removeAttribute("data-context-menu-open"))
})
</script>

<template>
  <!-- Outside the table: a <tbody> holds rows only. -->
  <Teleport v-if="isMounted" to="body">
    <ContextMenu v-model:open="isOpen">
      <ContextMenuTrigger as-child>
        <span ref="trigger" hidden />
      </ContextMenuTrigger>
      <ContextMenuContent>
        <DataTableRowMenuScope v-if="row" :row="row.original" surface="context">
          <slot />
        </DataTableRowMenuScope>
      </ContextMenuContent>
    </ContextMenu>
  </Teleport>
</template>
