<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { RequestLog } from "../logs-data"

const emit = defineEmits<{ select: [log: RequestLog] }>()
const log = useDataTableRow<RequestLog>()
</script>

<template>
  <RowMenuItem @select="emit('select', log)"> Copy request ID </RowMenuItem>
</template>
