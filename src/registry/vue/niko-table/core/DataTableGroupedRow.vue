<script setup lang="ts">
/** A group's row, for every kind of body. `$el` is its `<tr>`. */
import { computed, provide } from "vue"
import type { RowData } from "@tanstack/vue-table"
import { TableRow } from "@/components/ui/table"
import {
  countGroupRows,
  groupRowKey,
  type DataTableGroupRow,
  type GroupedRowsSetup,
} from "../lib/grouped-rows"
import { isInteractiveClickTarget } from "../lib/row-click"
import type { DataTableRow } from "../types"
import DataTableGroupedRowCells from "./DataTableGroupedRowCells.vue"

const props = defineProps<{
  row: DataTableRow<RowData>
  /** Place among the rows shown, after sorting and filtering. */
  displayIndex: number
  isExpanded: boolean
  /** From `useGroupedRows`. */
  setup: GroupedRowsSetup
}>()

const groupValue = computed(() => {
  const { row } = props
  return row.groupingColumnId && row.getGroupingValue(row.groupingColumnId)
})
const groupLabel = computed(() => String(groupValue.value ?? ""))
const count = computed(() => countGroupRows(props.row))

const group: DataTableGroupRow = {
  get row() {
    return props.row
  },
  get groupValue() {
    return groupValue.value
  },
  get groupLabel() {
    return groupLabel.value
  },
  get count() {
    return count.value
  },
  get isExpanded() {
    return props.isExpanded
  },
  get displayIndex() {
    return props.displayIndex
  },
  toggle: () => props.row.toggleExpanded(),
}
provide(groupRowKey, group)

const isCustom = computed(
  () => !!props.setup.default && (props.setup.enabledFor?.(props.row) ?? true),
)
const Custom = () => props.setup.default?.(group)

function handleClick(event: MouseEvent) {
  if (isInteractiveClickTarget(event.target as HTMLElement)) return
  // Not one of the records: the body's `@row-click` never hears of it.
  event.stopPropagation()
  props.row.toggleExpanded()
}
</script>

<template>
  <TableRow
    :data-row-index="displayIndex"
    :data-row-id="row.id"
    data-row-type="grouped"
    :data-expanded="isExpanded ? 'true' : undefined"
    class="group cursor-pointer bg-muted/40"
    @click="handleClick"
  >
    <Custom v-if="isCustom" />
    <DataTableGroupedRowCells v-else />
  </TableRow>
</template>
