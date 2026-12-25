<script setup lang="ts">
/** What you can do with a request: behind the "…" button and on right-click. */
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import type { RequestLog } from "./logs-data"

const emit = defineEmits<{
  view: [log: RequestLog]
  copyId: [log: RequestLog]
  filtered: [path: string]
}>()
const log = useDataTableRow<RequestLog>()
const { table } = useDataTable<RequestLog>()

function filterByPath() {
  table.setGlobalFilter(log.value.path)
  emit("filtered", log.value.path)
}
</script>

<template>
  <RowMenuItem @select="emit('view', log)">View details</RowMenuItem>
  <RowMenuItem @select="emit('copyId', log)">Copy request ID</RowMenuItem>
  <RowMenuItem
    :disabled="table.atoms.globalFilter.get() === log.path"
    @select="filterByPath"
  >
    Filter by this path
  </RowMenuItem>
</template>
