<script setup lang="ts">
/** Totals for the requests that match the filters. */
import { computed } from "vue"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import type { RequestLog } from "./logs-data"
import { percentile95 } from "./logs-format"

const { table } = useDataTable<RequestLog>()

const stats = computed(() => {
  const logs = table.getFilteredRowModel().rows.map(row => row.original)
  const errors = logs.filter(({ status }) => status >= 400).length
  const errorRate = logs.length ? (errors / logs.length) * 100 : 0
  return [
    { label: "Requests", value: logs.length.toLocaleString("en-US") },
    {
      label: "Error rate",
      value: `${errorRate.toFixed(1)}%`,
      tone: errorRate >= 10 && "text-destructive",
    },
    {
      label: "p95 latency",
      value: `${percentile95(logs.map(({ latencyMs }) => latencyMs))} ms`,
    },
  ]
})
</script>

<template>
  <div class="grid grid-cols-3 gap-2">
    <div
      v-for="{ label, value, tone } in stats"
      :key="label"
      class="flex flex-col gap-0.5 rounded-lg border bg-background px-3 py-2"
    >
      <span class="text-xs text-muted-foreground">{{ label }}</span>
      <span :class="['text-base font-semibold tabular-nums', tone]">{{
        value
      }}</span>
    </div>
  </div>
</template>
