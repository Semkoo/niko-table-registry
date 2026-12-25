<script setup lang="ts" generic="TData extends RowData, TValue">
/** A column's values to pick, for the column actions menu. */
import { computed } from "vue"
import type { RowData } from "@tanstack/vue-table"
import {
  DropdownMenuGroup,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { columnTitle } from "../lib/column-title"
import { facetedOptions } from "../lib/faceted-options"
import { useTableFacetedFilter } from "../lib/use-table-faceted-filter"
import { useTableFeature } from "../lib/use-table-feature"
import type {
  DataTableColumn,
  DataTableInstance,
  FacetedFilterEmits,
  FacetedFilterProps,
} from "../types"
import TableColumnOptionsLabel from "./TableColumnOptionsLabel.vue"
import TableFacetedFilterContent from "./TableFacetedFilterContent.vue"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = withDefaults(
  defineProps<
    FacetedFilterProps & {
      column: DataTableColumn<TData, TValue>
      table: DataTableInstance<TData>
      withSeparator?: boolean
    }
  >(),
  {
    multiple: true,
    withSeparator: true,
    showCounts: undefined,
    dynamicCounts: undefined,
    limitToFilteredRows: undefined,
  },
)

const emit = defineEmits<FacetedFilterEmits>()

useTableFeature()

const title = computed(() =>
  columnTitle(props.column, props.column.id, props.title),
)
const options = computed(() =>
  facetedOptions(props.table, props.column.id, props),
)
const { selectedValues, hasFilter, toggle, clear } = useTableFacetedFilter({
  column: () => props.column,
  multiple: () => props.multiple,
  onChange: value => emit("valueChange", value),
})

// The list handles its own keys. The menu blocks Tab, so Tab moves to the
// menu's first choice.
function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") return
  event.stopPropagation()
  if (event.key !== "Tab") return
  event.preventDefault()
  ;(event.currentTarget as Element)
    .closest('[role="menu"]')
    ?.querySelector<HTMLElement>('[role="menuitem"]')
    ?.focus()
}
</script>

<template>
  <DropdownMenuSeparator v-if="withSeparator" />
  <DropdownMenuGroup>
    <TableColumnOptionsLabel>
      <span>{{ multiple ? "Column Multi Select" : "Column Select" }}</span>
      <template #help>
        {{
          multiple
            ? "Select multiple options to filter"
            : "Select a single option to filter"
        }}
        - {{ title }}
      </template>
    </TableColumnOptionsLabel>
    <TableFacetedFilterContent
      :title="title"
      :options="options"
      :selected-values="selectedValues"
      :has-filter="hasFilter"
      :multiple="multiple"
      @select="toggle"
      @reset="clear"
      @keydown="onKeydown"
    />
  </DropdownMenuGroup>
</template>
