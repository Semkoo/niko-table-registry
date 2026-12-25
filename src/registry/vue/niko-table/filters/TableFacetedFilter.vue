<script setup lang="ts" generic="TData extends RowData, TValue">
/**
 * A button that opens a list of a column's values to filter by. Put your own
 * button in the `trigger` slot to replace the default one.
 */
import { computed, ref } from "vue"
import { PlusCircle, XCircle } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import TableFacetedFilterContent from "./TableFacetedFilterContent.vue"
import { columnTitle } from "../lib/column-title"
import { facetedOptions } from "../lib/faceted-options"
import { useTableFacetedFilter } from "../lib/use-table-faceted-filter"
import { useTableFeature } from "../lib/use-table-feature"
import type {
  DataTableColumn,
  DataTableInstance,
  FacetedFilterProps,
  Option,
} from "../types"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = withDefaults(
  defineProps<
    FacetedFilterProps & {
      column: DataTableColumn<TData, TValue>
      table: DataTableInstance<TData>
      /** Leaves out options with a count of 0, unless they are selected. */
      hideEmpty?: boolean
    }
  >(),
  {
    showCounts: undefined,
    dynamicCounts: undefined,
    limitToFilteredRows: undefined,
  },
)

useTableFeature()

const isOpen = ref(false)
const title = computed(() =>
  columnTitle(props.column, props.column.id, props.title),
)
const { selectedValues, hasFilter, onItemSelect, onReset } =
  useTableFacetedFilter({
    column: () => props.column,
    multiple: () => props.multiple,
    onValueChange: value => props.onValueChange?.(value),
  })

// Walks every row, so only while the options are on screen. After closing, the
// last ones stay for the fade-out.
const options = computed<Option[]>(previous => {
  const { size } = selectedValues.value
  if (!isOpen.value && (size === 0 || size > 2)) return previous ?? []
  const all = facetedOptions(props.table, props.column.id, props)
  return props.hideEmpty
    ? all.filter(
        ({ count, value }) => count !== 0 || selectedValues.value.has(value),
      )
    : all
})
const selectedOptions = computed(() =>
  options.value.filter(({ value }) => selectedValues.value.has(value)),
)

function pick(option: Option) {
  onItemSelect(option)
  if (!props.multiple) isOpen.value = false
}

function clearByKey(event: KeyboardEvent) {
  // The icon goes away: keep focus on the filter button.
  ;(event.currentTarget as Element).closest("button")?.focus()
  onReset()
}
</script>

<template>
  <Popover v-model:open="isOpen">
    <PopoverTrigger as-child>
      <slot name="trigger">
        <Button
          variant="outline"
          size="sm"
          :class="
            hasFilter
              ? 'h-8 border-primary/60 bg-primary/5 dark:border-primary/60 dark:bg-primary/10'
              : 'h-8 border-dashed'
          "
        >
          <div
            v-if="hasFilter"
            role="button"
            :aria-label="`Clear ${title} filter`"
            tabindex="0"
            class="rounded-sm opacity-70 transition-opacity hover:opacity-100 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
            @click.stop="onReset"
            @keydown.enter.prevent="clearByKey"
            @keydown.space.prevent="clearByKey"
          >
            <XCircle class="size-4" />
          </div>
          <PlusCircle v-else class="size-4" />
          {{ title }}
          <template v-if="selectedValues.size > 0">
            <Separator orientation="vertical" class="mx-2 h-4" />
            <Badge
              variant="secondary"
              class="rounded-sm px-1 font-normal lg:hidden"
            >
              {{ selectedValues.size }}
            </Badge>
            <div class="hidden items-center gap-1 lg:flex">
              <Badge
                v-if="selectedValues.size > 2"
                variant="secondary"
                class="rounded-sm px-1 font-normal"
              >
                {{ selectedValues.size }} selected
              </Badge>
              <template v-else>
                <Badge
                  v-for="option in selectedOptions"
                  :key="option.value"
                  variant="secondary"
                  class="rounded-sm px-1 font-normal"
                >
                  {{ option.label }}
                </Badge>
              </template>
            </div>
          </template>
        </Button>
      </slot>
    </PopoverTrigger>
    <PopoverContent class="w-52 p-0" align="start">
      <TableFacetedFilterContent
        :title="title"
        :options="options"
        :selected-values="selectedValues"
        :has-filter="hasFilter"
        :multiple="multiple"
        @select="pick"
        @reset="onReset"
      />
    </PopoverContent>
  </Popover>
</template>
