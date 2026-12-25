<script setup lang="ts">
/**
 * The grip an issue is dragged by. Off while a search or a filter hides rows:
 * you could not see where among them the issue lands.
 */
import { computed } from "vue"
import { GripVertical } from "@lucide/vue"
import DataTableRowDragHandle from "@/components/niko-table/components/DataTableRowDragHandle.vue"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import { Button } from "@/components/ui/button"
import type { Issue } from "./backlog-data"

defineProps<{ issue: Issue }>()

const REASON = "Clear the search and filters to reorder"
const { table } = useDataTable<Issue>()
const isFiltered = computed(
  () =>
    !!table.atoms.globalFilter.get() ||
    table.atoms.columnFilters.get().length > 0,
)
</script>

<template>
  <span v-if="isFiltered" :title="REASON">
    <Button
      type="button"
      variant="ghost"
      size="icon"
      class="size-8"
      disabled
      :aria-label="`Reordering ${issue.key} is off. ${REASON}`"
    >
      <GripVertical class="size-4 text-muted-foreground" />
    </Button>
  </span>
  <DataTableRowDragHandle v-else />
</template>
