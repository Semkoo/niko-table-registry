<script setup lang="ts">
/** Totals for the orders that match the filters. */
import { computed } from "vue"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import type { Order } from "./orders-data"
import { canShip, money } from "./orders-format"

const { table } = useDataTable<Order>()

const stats = computed(() => {
  const orders = table.getFilteredRowModel().rows.map(row => row.original)
  const sumOf = (payment: Order["payment"]) =>
    orders
      .filter(order => order.payment === payment)
      .reduce((sum, order) => sum + order.total, 0)
  return [
    { label: "Orders", value: orders.length },
    { label: "Paid revenue", value: money.format(sumOf("paid")) },
    { label: "Awaiting payment", value: money.format(sumOf("pending")) },
    { label: "To ship", value: orders.filter(canShip).length },
  ]
})
</script>

<template>
  <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
    <div
      v-for="{ label, value } in stats"
      :key="label"
      class="flex flex-col gap-0.5 rounded-lg border bg-background px-3 py-2"
    >
      <span class="text-xs text-muted-foreground">{{ label }}</span>
      <span class="text-base font-semibold tabular-nums">{{ value }}</span>
    </div>
  </div>
</template>
