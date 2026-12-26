<script setup lang="ts" generic="TData extends RowData">
/**
 * `DataTableBody` for long tables: only the rows in view are on the page. The
 * `DataTable` around it needs a height. Everything that goes in a
 * `DataTableBody` goes in here too.
 *
 * @example
 * <DataTable :height="600">
 *   <DataTableHeader />
 *   <DataTableVirtualizedBody @near-end="loadMore" />
 * </DataTable>
 */
import {
  computed,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  watch,
  type HTMLAttributes,
} from "vue"
import type { RowData } from "@tanstack/vue-table"
import { TableBody } from "@/components/ui/table"
import { useGroupedRows } from "../lib/grouped-rows"
import { resolveRowFromClick } from "../lib/row-click"
import { useBodyRows } from "../lib/use-body-rows"
import { useBodyScroll } from "../lib/use-body-scroll"
import { useDataTable } from "../lib/use-data-table"
import { useRowVirtualizer } from "../lib/use-row-virtualizer"
import type { ScrollEvent } from "../lib/create-scroll-handler"
import DataTableExpandedRow from "./DataTableExpandedRow.vue"
import DataTableGroupedRow from "./DataTableGroupedRow.vue"

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes["class"]
    /** About how tall a row is, in pixels. Rows are measured once drawn. */
    estimateSize?: number
    /**
     * Rows drawn past each edge of the view. More cost speed on every scroll,
     * fewer can show a blank edge on a slow device.
     */
    overscan?: number
    /**
     * Every row is exactly `estimateSize` tall, so none is measured: the
     * smoothest scroll. Not for rows that open, groups, or text that wraps.
     */
    fixedRowHeight?: boolean
    /** How many rows before the last one `@near-end` comes. */
    prefetchThreshold?: number
    /** How near the bottom counts as the bottom, in pixels. */
    scrollThreshold?: number
    rowClass?(row: TData): string | undefined
    cellClass?(row: TData, columnId: string): string | undefined
    // Props and not emits, as in `DataTableBody`.
    onRowClick?(row: TData, event: MouseEvent): void
    onScroll?: (event: ScrollEvent) => void
    onScrolledTop?: () => void
    onScrolledBottom?: () => void
    /** The last rows are near: load the next ones. Once for each length. */
    onNearEnd?: () => void
  }>(),
  {
    estimateSize: 34,
    overscan: 10,
    prefetchThreshold: 10,
    scrollThreshold: 50,
  },
)

const {
  table,
  layout,
  fixColumns,
  scrollContainer,
  registerRowScroller,
  activeCell,
} = useDataTable<TData>()
useBodyScroll(props)

const { rows, BodyRow, draggedIndex } = useBodyRows()
const data = computed(() => table.options.data)
const groupedRows = useGroupedRows()

// The row with the focus stays on the page out of view too: without it the focus
// goes to the page, and the keys no longer scroll the table.
const focusedId = shallowRef<string>()
const focusedIndex = computed(() =>
  focusedId.value === undefined
    ? -1
    : rows.value.findIndex(row => row.id === focusedId.value),
)
/** Keeps the row of this body that a node is in, or in what is open under it. */
function keepRowOf(node: EventTarget | null, body: EventTarget | null) {
  const row = [...(body as HTMLElement).children].find(child =>
    child.contains(node as Node | null),
  ) as HTMLElement | undefined
  const own = row?.dataset.rowId ? row : row?.previousElementSibling
  focusedId.value = (own as HTMLElement | null | undefined)?.dataset.rowId
}
function handleBlur({ relatedTarget, target, currentTarget }: FocusEvent) {
  // Only the window lost the focus, which comes back to the same place.
  if (!relatedTarget && document.activeElement === target) return
  keepRowOf(relatedTarget, currentTarget)
}

const {
  rows: drawn,
  isReady,
  measureRow,
  scrollToIndex,
} = useRowVirtualizer(scrollContainer, () => ({
  count: rows.value.length,
  estimateSize: props.estimateSize,
  overscan: props.overscan,
  isFixedHeight: props.fixedRowHeight,
  keep: [focusedIndex.value, draggedIndex.value ?? -1].filter(i => i >= 0),
}))
const drawnRows = computed(() =>
  drawn.value.items.flatMap(({ index, gap }) => {
    const row = rows.value[index]
    return row ? [{ row, index, gap }] : []
  }),
)
// Not before the columns keep their width: text that wraps until then would
// count as a tall row.
const rowRef = computed(() =>
  !props.fixedRowHeight && layout.value.isFixed ? measureRow : undefined,
)

onMounted(() => registerRowScroller(scrollToIndex))
onBeforeUnmount(() => registerRowScroller(null))

// Rows are drawn and no width is set yet: take the ones the first rows give.
watch(
  () => isReady.value && !layout.value.isFixed,
  needsWidths => {
    if (needsWidths) fixColumns()
  },
  { flush: "post", immediate: true },
)

const isNearEnd = computed(
  () =>
    isReady.value &&
    drawn.value.lastInView >= rows.value.length - 1 - props.prefetchThreshold,
)
watch(
  // Again when rows came and the end is still near.
  () => isNearEnd.value && rows.value.length,
  isNear => {
    if (isNear) props.onNearEnd?.()
  },
  { flush: "post", immediate: true },
)

const isActive = (index: number) => {
  const range = activeCell.value?.rowRange
  return !!range && index >= range.min && index <= range.max
}

function handleClick(event: MouseEvent) {
  const row = resolveRowFromClick(
    event.target as HTMLElement,
    table,
    event.currentTarget as HTMLElement,
  )
  if (row) props.onRowClick?.(row.original, event)
}
</script>

<template>
  <TableBody
    :class="props.class"
    v-bind="onRowClick ? { onClick: handleClick } : {}"
    @focusin="keepRowOf($event.target, $event.currentTarget)"
    @focusout="handleBlur"
  >
    <!-- The rows above, as one empty row. -->
    <tr v-if="drawn.before > 0" aria-hidden="true">
      <td
        :colspan="layout.columns.size"
        :style="{ height: `${drawn.before}px`, padding: 0, border: 'none' }"
      />
    </tr>
    <template v-for="{ row, index, gap } in drawnRows" :key="row.id">
      <!-- Only next to a kept row that is out of view. -->
      <tr v-if="gap > 0" aria-hidden="true">
        <td
          :colspan="layout.columns.size"
          :style="{ height: `${gap}px`, padding: 0, border: 'none' }"
        />
      </tr>
      <DataTableGroupedRow
        v-if="groupedRows && row.getIsGrouped?.()"
        :ref="rowRef"
        :row="row"
        :display-index="index"
        :is-expanded="row.getIsExpanded()"
        :setup="groupedRows"
      />
      <template v-else>
        <BodyRow
          :ref="rowRef"
          :row="row"
          :display-index="index"
          :data="data as readonly RowData[]"
          :is-selected="row.getIsSelected?.() ?? false"
          :is-expanded="row.getIsExpanded?.() ?? false"
          :is-clickable="!!onRowClick"
          :data-active-row="isActive(index) ? 'true' : undefined"
          :class="rowClass?.(row.original as TData)"
          :cell-class="cellClass"
        />
        <DataTableExpandedRow v-if="row.getIsExpanded?.()" :row="row" />
      </template>
    </template>
    <tr v-if="drawn.after > 0" aria-hidden="true">
      <td
        :colspan="layout.columns.size"
        :style="{ height: `${drawn.after}px`, padding: 0, border: 'none' }"
      />
    </tr>
    <slot />
  </TableBody>
</template>
