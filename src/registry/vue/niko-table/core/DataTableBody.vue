<script setup lang="ts" generic="TData extends RowData">
import {
  computed,
  getCurrentInstance,
  onMounted,
  watch,
  type HTMLAttributes,
} from "vue"
import type { RowData } from "@tanstack/vue-table"
import { TableBody } from "@/components/ui/table"
import { useDataTable } from "../lib/use-data-table"
import {
  createScrollHandler,
  type ScrollEvent,
} from "../lib/create-scroll-handler"
import { resolveRowFromClick } from "../lib/row-click"
import type { DataTableRow } from "../types"
import DataTableBodyRow from "./DataTableBodyRow.vue"

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes["class"]
    /** How near the bottom counts as the bottom, in pixels. */
    scrollThreshold?: number
    // Listen with `@row-click`, `@scroll`, `@scrolled-top` and
    // `@scrolled-bottom`. Props and not emits, so the body knows whether
    // anyone listens: only then do rows look clickable.
    /**
     * A click on a row, not on a button, link or field in it. Written as a
     * method, so `@row-click="(row: Person) => …"` type-checks: a template
     * cannot tell this component the row type any other way.
     */
    onRowClick?(row: TData, event: MouseEvent): void
    onScroll?: (event: ScrollEvent) => void
    onScrolledTop?: () => void
    onScrolledBottom?: () => void
  }>(),
  { scrollThreshold: 50 },
)

const { table, isLoading } = useDataTable<TData>()

const rows = computed(() =>
  isLoading.value ? [] : (table.getRowModel().rows as DataTableRow<TData>[]),
)
const data = computed(() => table.options.data)

function handleClick(event: MouseEvent) {
  const row = resolveRowFromClick(event.target as HTMLElement, table)
  if (row) props.onRowClick?.(row.original, event)
}

// The scroll box is `DataTable`'s, around this body.
const instance = getCurrentInstance()
onMounted(() => {
  const box = (instance?.proxy?.$el as HTMLElement).closest(
    '[data-slot="table-container"]',
  )
  watch(
    () => ({
      onScroll: props.onScroll,
      onScrolledTop: props.onScrolledTop,
      onScrolledBottom: props.onScrolledBottom,
      scrollThreshold: props.scrollThreshold,
    }),
    (options, _, onStop) => {
      const { onScroll, onScrolledTop, onScrolledBottom } = options
      if (!box || !(onScroll || onScrolledTop || onScrolledBottom)) return
      const handler = createScrollHandler(options)
      box.addEventListener("scroll", handler, { passive: true })
      onStop(() => box.removeEventListener("scroll", handler))
    },
    { immediate: true },
  )
})
</script>

<template>
  <TableBody
    :class="props.class"
    v-bind="onRowClick ? { onClick: handleClick } : {}"
  >
    <DataTableBodyRow
      v-for="(row, index) in rows"
      :key="row.id"
      :row="row as unknown as DataTableRow<RowData>"
      :display-index="index"
      :data="data"
      :is-selected="row.getIsSelected?.() ?? false"
      :is-expanded="row.getIsExpanded?.() ?? false"
      :is-clickable="!!onRowClick"
    />
    <slot />
  </TableBody>
</template>
