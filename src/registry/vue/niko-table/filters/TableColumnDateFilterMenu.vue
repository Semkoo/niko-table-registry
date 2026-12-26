<script setup lang="ts" generic="TData extends RowData, TValue">
/** A button in a column's header that opens a calendar to filter it. */
import type { RowData } from "@tanstack/vue-table"
import { CalendarIcon, CalendarX2 } from "@lucide/vue"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import type { DataTableColumn, DateFilterProps } from "../types"
import TableColumnDateFilterOptions from "./TableColumnDateFilterOptions.vue"
import { useTableFeature } from "../lib/use-table-feature"
import TableColumnFilterTrigger from "./TableColumnFilterTrigger.vue"

defineOptions({ tableFeatures: { enableFilters: true } })
useTableFeature()

const props = withDefaults(
  defineProps<DateFilterProps & { column: DataTableColumn<TData, TValue> }>(),
  { multiple: true },
)
</script>

<template>
  <Popover>
    <PopoverTrigger as-child>
      <TableColumnFilterTrigger :column="column">
        <component
          :is="column.getIsFiltered() ? CalendarX2 : CalendarIcon"
          class="size-3.5"
        />
        <span class="sr-only">Filter by date</span>
      </TableColumnFilterTrigger>
    </PopoverTrigger>
    <PopoverContent align="end" class="w-auto p-0">
      <TableColumnDateFilterOptions v-bind="props" :with-separator="false" />
    </PopoverContent>
  </Popover>
</template>
