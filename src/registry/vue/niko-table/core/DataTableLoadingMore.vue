<script setup lang="ts">
/** A "Loading more…" row at the end of the body, for infinite scroll. */
import type { HTMLAttributes } from "vue"
import { TableCell, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { useDataTable } from "../composables/use-data-table"

const props = defineProps<{
  class?: HTMLAttributes["class"]
  colSpan?: number
  /** Whether the next page is being fetched. */
  isFetching: boolean
}>()

const { table, columns } = useDataTable()
</script>

<template>
  <TableRow v-if="isFetching" data-slot="datatable-loading-more-row">
    <TableCell
      :colspan="
        colSpan ?? (table.getVisibleLeafColumns().length || columns.length)
      "
      :class="cn('text-center text-xs text-muted-foreground', props.class)"
    >
      <span class="inline-flex items-center justify-center gap-2 py-3">
        <span
          class="inline-block size-3.5 animate-spin rounded-full border-2 border-muted-foreground/60 border-t-transparent"
        />
        <slot>Loading more…</slot>
      </span>
    </TableCell>
  </TableRow>
</template>
