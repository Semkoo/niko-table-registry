<script setup lang="ts">
/**
 * The scroll box and the `<table>` in it. Give it a height to scroll the rows
 * and to use `DataTableBody`'s scroll events.
 *
 * @example
 * <DataTable :height="600">
 *   <DataTableHeader />
 *   <DataTableBody @scrolled-bottom="loadMore" />
 * </DataTable>
 */
import {
  computed,
  nextTick,
  normalizeClass,
  watch,
  type HTMLAttributes,
} from "vue"
import { cn } from "@/lib/utils"
import { useDataTable } from "../lib/use-data-table"
import DataTableColumnResizeLine from "./DataTableColumnResizeLine.vue"

const props = defineProps<{
  class?: HTMLAttributes["class"]
  /** Pixels, or any CSS length. Wins over `h-[…]` in `class`. */
  height?: number | string
  /** Defaults to `height`. Wins over `max-h-[…]` in `class`. */
  maxHeight?: number | string
}>()

const { scrollContainer, layout, table } = useDataTable()
// Not `ref="scrollContainer"`: a new Vite app's type check calls it unused.
const setScrollContainer = (element: unknown) => {
  scrollContainer.value = element as HTMLElement | null
}

/** The control in this table that has the focus, or opened the menu that has it. */
function getFocusedControl() {
  let element = document.activeElement
  while (element && !scrollContainer.value?.contains(element)) {
    const menu: Element | null = element.closest("[role=menu]")
    if (!menu) return null
    element =
      document.querySelector(`[aria-controls="${CSS.escape(menu.id)}"]`) ??
      // The right-click menu has no button. It marks its row.
      document.querySelector("tr[data-context-menu-open]")
    if (element && menu.contains(element)) return null
  }
  return element
}

// Hiding a column or removing a row takes the button away that had focus, and
// the browser then starts from the top of the page. Keep the keyboard in the
// table. A row that only moves loses it too: give it back.
watch(
  () => [table.atoms.columnVisibility?.get(), table.getRowModel().rows],
  async () => {
    const control = getFocusedControl()
    if (!control) return
    await nextTick()
    const active = document.activeElement
    const isLost = active === document.body
    if (control.isConnected && isLost)
      (control as HTMLElement).focus({ preventScroll: true })
    // Also from a menu that is fading out: it has no button to go back to.
    else if (!control.isConnected && (isLost || active?.closest("[role=menu]")))
      scrollContainer.value?.focus({ preventScroll: true })
  },
)

const toLength = (value: number | string | undefined) =>
  typeof value === "number" ? `${value}px` : value

/** `h-[600px]` and `max-h-[400px]` become inline styles; the rest stays. */
const parsed = computed(() => {
  let height: string | undefined
  let maxHeight: string | undefined
  const rest: string[] = []
  for (const name of normalizeClass(props.class).split(/\s+/)) {
    const match = /^(max-)?h-\[([^\]]+)\]$/.exec(name)
    if (!match) rest.push(name)
    else if (match[1]) maxHeight = match[2]
    else height = match[2]
  }
  return { height, maxHeight, class: rest.join(" ") }
})

const style = computed(() => {
  const height = toLength(props.height) ?? parsed.value.height
  return {
    height,
    maxHeight: toLength(props.maxHeight) ?? parsed.value.maxHeight ?? height,
  }
})
</script>

<template>
  <!-- tabindex: without it the keyboard cannot scroll a table that has no
       control in it. -->
  <div
    :ref="setScrollContainer"
    data-slot="table-container"
    tabindex="0"
    :class="
      cn(
        'relative w-full overflow-auto rounded-lg border outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
        '[&::-webkit-scrollbar]:h-2.5 [&::-webkit-scrollbar]:w-2.5',
        '[&::-webkit-scrollbar-track]:bg-transparent',
        '[&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border/40',
        'hover:[&::-webkit-scrollbar-thumb]:bg-border',
        '[&::-webkit-scrollbar-thumb:hover]:bg-border/80!',
        parsed.class,
      )
    "
    :style="style"
  >
    <table
      data-slot="table"
      class="w-full caption-bottom text-sm"
      :style="layout.tableStyle"
    >
      <slot />
    </table>
    <DataTableColumnResizeLine />
  </div>
</template>
