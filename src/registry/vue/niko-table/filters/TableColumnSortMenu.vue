<script setup lang="ts" generic="TData extends RowData, TValue">
/** A button with a column's sort choices. */
import { computed, type HTMLAttributes } from "vue"
import type { RowData } from "@tanstack/vue-table"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { SORT_ICONS, type SortIconVariant } from "../config/data-table"
import { FILTER_VARIANTS } from "../lib/constants"
import { useTableFeature } from "../lib/use-table-feature"
import type { DataTableColumn, DataTableInstance } from "../types"
import TableColumnSortOptions from "./TableColumnSortOptions.vue"

defineOptions({ tableFeatures: { enableSorting: true } })

const props = defineProps<{
  class?: HTMLAttributes["class"]
  column: DataTableColumn<TData, TValue>
  /** Shows the place in the sort when sorting by several columns. */
  table?: DataTableInstance<TData>
  /** Which icons and words to use. Defaults to the column's variant. */
  variant?: SortIconVariant
}>()

useTableFeature()

const sorted = computed(() => props.column.getIsSorted())
const icon = computed(() => {
  const variant =
    props.variant ??
    props.column.columnDef.meta?.variant ??
    FILTER_VARIANTS.TEXT
  const icons = SORT_ICONS[variant] ?? SORT_ICONS[FILTER_VARIANTS.TEXT]
  return icons[sorted.value || "unsorted"]
})
const place = computed(() =>
  (props.table?.atoms.sorting.get().length ?? 0) > 1
    ? props.column.getSortIndex() + 1
    : 0,
)
</script>

<template>
  <DropdownMenu v-if="column.getCanSort()">
    <DropdownMenuTrigger as-child>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        :class="
          cn(
            'size-7 transition-opacity dark:text-muted-foreground',
            sorted && 'text-primary',
            props.class,
          )
        "
      >
        <div class="relative flex items-center justify-center">
          <component :is="icon" class="size-4" />
          <span
            v-if="place > 0"
            class="absolute -top-1 -right-2 flex size-3 items-center justify-center rounded-full bg-primary text-[9px] text-primary-foreground"
          >
            {{ place }}
          </span>
        </div>
        <span class="sr-only">Sort column</span>
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-48">
      <TableColumnSortOptions
        :column="column"
        :table="table"
        :variant="variant"
        :with-separator="false"
      />
    </DropdownMenuContent>
  </DropdownMenu>
</template>
