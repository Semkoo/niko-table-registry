<script setup lang="ts" generic="TData extends RowData">
import { computed, type HTMLAttributes } from "vue"
import type { RowData } from "@tanstack/vue-table"
import { TableBody } from "@/components/ui/table"
import { useGroupedRows } from "../lib/grouped-rows"
import { resolveRowFromClick } from "../lib/row-click"
import { useBodyRows } from "../lib/use-body-rows"
import { useBodyScroll } from "../lib/use-body-scroll"
import { useDataTable } from "../lib/use-data-table"
import type { ScrollEvent } from "../lib/create-scroll-handler"
import DataTableExpandedRow from "./DataTableExpandedRow.vue"
import DataTableGroupedRow from "./DataTableGroupedRow.vue"

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes["class"]
    /** How near the bottom counts as the bottom, in pixels. */
    scrollThreshold?: number
    rowClass?(row: TData): string | undefined
    cellClass?(row: TData, columnId: string): string | undefined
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

const { table } = useDataTable<TData>()
useBodyScroll(props)

const { rows, BodyRow } = useBodyRows()
const data = computed(() => table.options.data)
const groupedRows = useGroupedRows()

function handleClick(event: MouseEvent) {
  const target = event.target as HTMLElement
  // Not a row of a table inside one of these rows.
  const body = target.closest("tr[data-row-id]")?.closest("tbody")
  if (body !== event.currentTarget) return
  const row = resolveRowFromClick(target, table)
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
        v-if="groupedRows && row.getIsGrouped?.()"
        :row="row"
        :display-index="index"
        :is-expanded="row.getIsExpanded()"
        :setup="groupedRows"
      />
      <template v-else>
        <BodyRow
          :row="row"
          :display-index="index"
          :data="data as readonly RowData[]"
          :is-selected="row.getIsSelected?.() ?? false"
          :is-expanded="row.getIsExpanded?.() ?? false"
          :is-clickable="!!onRowClick"
          :class="rowClass?.(row.original as TData)"
          :cell-class="cellClass"
        />
        <DataTableExpandedRow v-if="row.getIsExpanded?.()" :row="row" />
      </template>
    </template>
    <slot />
  </TableBody>
</template>
