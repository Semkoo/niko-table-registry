<script setup lang="ts" generic="TData extends RowData">
/** A reset button that shows only while there is something to reset. */
import { computed, type HTMLAttributes } from "vue"
import { X } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useTableFeature } from "../lib/use-table-feature"
import type { DataTableInstance, TableClearFilterProps } from "../types"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = withDefaults(
  defineProps<
    TableClearFilterProps & {
      class?: HTMLAttributes["class"]
      table: DataTableInstance<TData>
    }
  >(),
  {
    variant: "outline",
    size: "sm",
    showIcon: true,
    enableResetColumnFilters: true,
    enableResetGlobalFilter: true,
    enableResetSorting: true,
    excludeColumnIds: () => [],
  },
)

useTableFeature()

/** Whether the table left the sort or the filters it started with. */
const differs = (now: unknown[] = [], start: unknown[] = []) =>
  JSON.stringify(now) !== JSON.stringify(start)

const hasAnythingToReset = computed(() => {
  const { columnFilters, globalFilter, sorting } = props.table.atoms
  const start = props.table.initialState
  const search = globalFilter?.get()
  return (
    (props.enableResetColumnFilters &&
      (props.excludeColumnIds.length > 0
        ? columnFilters
            ?.get()
            .some(filter => !props.excludeColumnIds.includes(filter.id))
        : differs(columnFilters?.get(), start.columnFilters))) ||
    // Spaces alone cannot be seen in the box, so they do not count.
    (props.enableResetGlobalFilter &&
      !!(typeof search === "string" ? search.trim() : search)) ||
    (props.enableResetSorting && differs(sorting?.get(), start.sorting))
  )
})

function reset() {
  if (props.enableResetColumnFilters) {
    if (props.excludeColumnIds.length > 0) {
      props.table.setColumnFilters?.(filters =>
        filters.filter(filter => props.excludeColumnIds.includes(filter.id)),
      )
    } else {
      props.table.resetColumnFilters?.()
    }
  }
  if (props.enableResetGlobalFilter) props.table.setGlobalFilter?.("")
  if (props.enableResetSorting) props.table.resetSorting?.()
}
</script>

<template>
  <Button
    v-if="hasAnythingToReset"
    type="button"
    :variant="variant"
    :size="size"
    :class="cn('h-8', props.class)"
    @click="reset"
  >
    <X v-if="showIcon" class="mr-2 h-4 w-4" />
    <slot>Reset</slot>
  </Button>
</template>
