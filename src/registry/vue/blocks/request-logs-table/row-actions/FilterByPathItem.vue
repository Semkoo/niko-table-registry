<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import type { RequestLog } from "../logs-data"

const emit = defineEmits<{ select: [log: RequestLog] }>()
const log = useDataTableRow<RequestLog>()
const { table } = useDataTable<RequestLog>()

function filter() {
  table.setGlobalFilter(log.value.path)
  emit("select", log.value)
}
</script>

<template>
  <RowMenuItem
    :disabled="table.atoms.globalFilter.get() === log.path"
    @select="filter"
  >
    Filter by this path
  </RowMenuItem>
</template>
