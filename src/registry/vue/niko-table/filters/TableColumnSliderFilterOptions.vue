<script setup lang="ts" generic="TData extends RowData, TValue">
/** A slider for a column's range, for the column actions menu. */
import { computed } from "vue"
import type { RowData } from "@tanstack/vue-table"
import {
  DropdownMenuGroup,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { columnTitle } from "../lib/column-title"
import { useTableFeature } from "../lib/use-table-feature"
import type { DataTableColumn, SliderFilterProps } from "../types"
import TableColumnOptionsLabel from "./TableColumnOptionsLabel.vue"
import TableSliderFilterFields from "./TableSliderFilterFields.vue"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = withDefaults(
  defineProps<
    SliderFilterProps & {
      column: DataTableColumn<TData, TValue>
      withSeparator?: boolean
    }
  >(),
  { withSeparator: true },
)

useTableFeature()

const title = computed(() =>
  columnTitle(props.column, props.column.id, props.title),
)
const fieldProps = computed(() => {
  const rest: Omit<typeof props, "withSeparator"> & {
    withSeparator?: boolean
  } = { ...props }
  delete rest.withSeparator
  return rest
})
</script>

<template>
  <DropdownMenuSeparator v-if="withSeparator" />
  <DropdownMenuGroup>
    <TableColumnOptionsLabel>
      <span>Range Filter</span>
      <template #help>Set a range to filter values - {{ title }}</template>
    </TableColumnOptionsLabel>
    <!-- The fields handle their own keys. Escape still closes the menu. -->
    <TableSliderFilterFields
      v-bind="fieldProps"
      class="p-2"
      @keydown="$event.key === 'Escape' || $event.stopPropagation()"
    />
  </DropdownMenuGroup>
</template>
