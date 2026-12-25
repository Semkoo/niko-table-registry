<script setup lang="ts" generic="TData extends RowData">
import { computed, type HTMLAttributes } from "vue"
import type { RowData } from "@tanstack/vue-table"
import { TableBody } from "@/components/ui/table"
import { useGroupedRows } from "../lib/grouped-rows"
import { resolveRowFromClick } from "../lib/row-click"
import { useBodyScroll } from "../lib/use-body-scroll"
import { useDataTable } from "../lib/use-data-table"
import type { ScrollEvent } from "../lib/create-scroll-handler"
import type { DataTableRow } from "../types"
import DataTableBodyRow from "./DataTableBodyRow.vue"
import DataTableExpandedRow from "./DataTableExpandedRow.vue"
import DataTableGroupedRow from "./DataTableGroupedRow.vue"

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
useBodyScroll(props)

const rows = computed(() =>
  isLoading.value ? [] : (table.getRowModel().rows as DataTableRow<RowData>[]),
)
const data = computed(() => table.options.data)
const groupedRows = useGroupedRows()

function handleClick(event: MouseEvent) {
  const row = resolveRowFromClick(event.target as HTMLElement, table)
  if (row) props.onRowClick?.(row.original, event)
}
</script>

<template>
  <TableBody
    :class="props.class"
    v-bind="onRowClick ? { onClick: handleClick } : {}"
  >
    <template v-for="(row, index) in rows" :key="row.id">
      <DataTableGroupedRow
        v-if="row.getIsGrouped?.() && groupedRows()"
        :row="row"
        :display-index="index"
        :is-expanded="row.getIsExpanded()"
        :setup="groupedRows()!"
      />
      <template v-else>
        <DataTableBodyRow
          :row="row"
          :display-index="index"
          :data="data as readonly RowData[]"
          :is-selected="row.getIsSelected?.() ?? false"
          :is-expanded="row.getIsExpanded?.() ?? false"
          :is-clickable="!!onRowClick"
        />
        <DataTableExpandedRow v-if="row.getIsExpanded?.()" :row="row" />
      </template>
    </template>
    <slot />
  </TableBody>
</template>
