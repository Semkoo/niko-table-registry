<script setup lang="ts" generic="TData extends RowData, TValue">
/** A calendar to filter a column of dates, for the column actions menu. */
import { computed } from "vue"
import type { RowData } from "@tanstack/vue-table"
import { Button } from "@/components/ui/button"
import {
  DropdownMenuGroup,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { columnTitle } from "../lib/column-title"
import { toDate } from "../lib/date-filter"
import { rangeFilterValue } from "../lib/filter-functions"
import { useTableFeature } from "../lib/use-table-feature"
import type { DataTableColumn, DateFilterProps } from "../types"
import TableColumnOptionsLabel from "./TableColumnOptionsLabel.vue"
import TableDateCalendar from "./TableDateCalendar.vue"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = withDefaults(
  defineProps<
    DateFilterProps & {
      column: DataTableColumn<TData, TValue>
      withSeparator?: boolean
    }
  >(),
  { multiple: true, withSeparator: true },
)

useTableFeature()

const title = computed(() =>
  columnTitle(props.column, props.column.id, props.title),
)
const dates = computed(() => {
  const value = rangeFilterValue(props.column.getFilterValue())
  return (Array.isArray(value) ? value : [value])
    .slice(0, props.multiple ? 2 : 1)
    .map(toDate)
})
const setFilter = (days: number[]) =>
  props.column.setFilterValue(days.length > 0 ? days : undefined)
</script>

<template>
  <DropdownMenuSeparator v-if="withSeparator" />
  <DropdownMenuGroup>
    <TableColumnOptionsLabel>
      <span>{{ multiple ? "Date Range Filter" : "Date Filter" }}</span>
      <template #help>
        {{ multiple ? "Select a date range" : "Select a date" }} to filter -
        {{ title }}
      </template>
    </TableColumnOptionsLabel>
    <!-- The calendar handles its own keys. Escape still closes the menu. -->
    <div @keydown="$event.key === 'Escape' || $event.stopPropagation()">
      <TableDateCalendar
        :dates="dates"
        :range="multiple"
        :label="title"
        @select="setFilter"
      />
      <div class="px-2 pb-2">
        <Button
          type="button"
          :aria-label="`Clear ${title} filter`"
          variant="outline"
          size="sm"
          class="w-full"
          @click="setFilter([])"
        >
          Clear
        </Button>
      </div>
    </div>
  </DropdownMenuGroup>
</template>
