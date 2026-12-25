<script setup lang="ts">
/** Placeholder rows, shown while the root's `is-loading` is on. */
import { computed, type HTMLAttributes } from "vue"
import { Skeleton } from "@/components/ui/skeleton"
import { TableCell, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { useDataTable } from "../composables/use-data-table"

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes["class"]
    colSpan?: number
    /** Match your page size, so the table does not jump. */
    rows?: number
    cellClass?: HTMLAttributes["class"]
    skeletonClass?: HTMLAttributes["class"]
  }>(),
  { rows: 5 },
)

const { table, columns, isLoading } = useDataTable()
const visibleColumns = computed(() => table.getVisibleLeafColumns())
</script>

<template>
  <template v-if="isLoading">
    <TableRow v-if="$slots.default">
      <TableCell
        :colspan="colSpan ?? (visibleColumns.length || columns.length)"
        :class="cn('h-24 text-center', props.class)"
      >
        <slot />
      </TableCell>
    </TableRow>
    <template v-else>
      <TableRow v-for="row in rows" :key="row">
        <TableCell
          v-for="column in visibleColumns"
          :key="column.id"
          :class="cellClass"
          :style="
            column.columnDef.size
              ? { width: `${column.columnDef.size}px` }
              : undefined
          "
        >
          <Skeleton :class="cn('h-4 w-full', skeletonClass)" />
        </TableCell>
      </TableRow>
    </template>
  </template>
</template>
