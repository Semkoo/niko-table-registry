<script setup lang="ts" generic="TData extends RowData, TValue">
/** Sort choices for a column's menu. Shift adds the column to the sort. */
import { computed, onMounted, onUnmounted } from "vue"
import { Check } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import {
  SORT_ICONS,
  SORT_LABELS,
  type SortIconVariant,
} from "../config/data-table"
import { FILTER_VARIANTS } from "../lib/constants"
import { useTableFeature } from "../lib/use-table-feature"
import type { DataTableColumn, DataTableInstance } from "../types"
import TableColumnOptionsLabel from "./TableColumnOptionsLabel.vue"

defineOptions({ tableFeatures: { enableSorting: true } })

const props = withDefaults(
  defineProps<{
    column: DataTableColumn<TData, TValue>
    /** Shows the place in the sort when sorting by several columns. */
    table?: DataTableInstance<TData>
    /** Which icons and words to use. Defaults to the column's variant. */
    variant?: SortIconVariant
    withSeparator?: boolean
  }>(),
  { withSeparator: true },
)

useTableFeature()

const variant = computed(
  () =>
    props.variant ??
    props.column.columnDef.meta?.variant ??
    FILTER_VARIANTS.TEXT,
)
const icons = computed(
  () => SORT_ICONS[variant.value] ?? SORT_ICONS[FILTER_VARIANTS.TEXT],
)
const labels = computed(
  () => SORT_LABELS[variant.value] ?? SORT_LABELS[FILTER_VARIANTS.TEXT],
)
const sorted = computed(() => props.column.getIsSorted())
const place = computed(() =>
  (props.table?.atoms.sorting.get().length ?? 0) > 1
    ? props.column.getSortIndex() + 1
    : 0,
)

// Enter on an item makes a click that does not know about Shift, so follow the
// key itself. Capture: the menu keeps keys to itself.
let isShiftDown = false
const followShift = (event: KeyboardEvent) => {
  if (event.key === "Shift") isShiftDown = event.type === "keydown"
}
onMounted(() => {
  window.addEventListener("keydown", followShift, { capture: true })
  window.addEventListener("keyup", followShift, { capture: true })
})
onUnmounted(() => {
  window.removeEventListener("keydown", followShift, { capture: true })
  window.removeEventListener("keyup", followShift, { capture: true })
})

function sort(direction: "asc" | "desc", event: MouseEvent) {
  props.column.toggleSorting(
    direction === "desc",
    props.column.getCanMultiSort() && (isShiftDown || event.shiftKey),
  )
}
</script>

<template>
  <DropdownMenuSeparator v-if="withSeparator" />
  <DropdownMenuGroup>
    <TableColumnOptionsLabel>
      <span>Column Sort</span>
      <Tooltip v-if="place > 0">
        <TooltipTrigger as-child>
          <span
            :tabindex="-1"
            class="flex size-4 cursor-help items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground"
          >
            {{ place }}
          </span>
        </TooltipTrigger>
        <TooltipContent side="right">
          Sort priority (order in which columns are sorted)
        </TooltipContent>
      </Tooltip>
      <template #help>TIP: Hold 'shift' key to enable multi sort</template>
    </TableColumnOptionsLabel>
    <DropdownMenuItem
      v-for="direction in ['asc', 'desc'] as const"
      :key="direction"
      :class="
        cn(
          'flex items-center',
          sorted === direction && 'bg-accent text-accent-foreground',
        )
      "
      @click="sort(direction, $event)"
    >
      <component
        :is="icons[direction]"
        class="mr-2 size-4 text-muted-foreground/70"
      />
      <span class="flex-1">{{ labels[direction] }}</span>
      <Check v-if="sorted === direction" class="ml-2 size-4" />
    </DropdownMenuItem>
    <DropdownMenuItem v-if="sorted" @click="column.clearSorting()">
      <component
        :is="icons.unsorted"
        class="mr-2 size-4 text-muted-foreground/70"
      />
      Clear Sort
    </DropdownMenuItem>
  </DropdownMenuGroup>
</template>
