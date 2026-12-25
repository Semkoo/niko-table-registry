<script setup lang="ts">
/** One "Loading..." row, shown while the root's `is-loading` is on. */
import type { HTMLAttributes } from "vue"
import { TableCell, TableRow } from "@/components/ui/table"
import { useDataTable } from "../composables/use-data-table"

const props = defineProps<{
  class?: HTMLAttributes["class"]
  colSpan?: number
}>()

const { table, columns, isLoading } = useDataTable()
</script>

<template>
  <TableRow v-if="isLoading">
    <TableCell
      :colspan="
        colSpan ?? (table.getVisibleLeafColumns().length || columns.length)
      "
      :class="props.class ?? 'h-24 text-center'"
    >
      <slot>
        <div class="flex items-center justify-center gap-2">
          <div
            class="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent"
          />
          <span class="text-sm text-muted-foreground">Loading...</span>
        </div>
      </slot>
    </TableCell>
  </TableRow>
</template>
