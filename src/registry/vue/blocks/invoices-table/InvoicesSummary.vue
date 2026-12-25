<script setup lang="ts">
/** Totals for the invoices that match the filters. */
import { computed } from "vue"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import { canMarkPaid, TODAY, type Invoice } from "./invoices-data"
import { formatMoney } from "./invoices-format"

const { table } = useDataTable<Invoice>()

const isThisMonth = (date: Date | null) =>
  date?.toISOString().slice(0, 7) === TODAY.toISOString().slice(0, 7)

const stats = computed(() => {
  const invoices = table.getFilteredRowModel().rows.map(row => row.original)
  const stat = (label: string, list: Invoice[]) => ({
    label,
    total: formatMoney(list.reduce((sum, { amount }) => sum + amount, 0)),
    count: list.length,
  })
  return [
    stat("Outstanding", invoices.filter(canMarkPaid)),
    stat(
      "Overdue",
      invoices.filter(({ status }) => status === "overdue"),
    ),
    stat(
      "Paid this month",
      invoices.filter(({ paidAt }) => isThisMonth(paidAt)),
    ),
    stat(
      "Drafts",
      invoices.filter(({ status }) => status === "draft"),
    ),
  ]
})
</script>

<template>
  <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
    <div
      v-for="{ label, total, count } in stats"
      :key="label"
      role="group"
      :aria-label="label"
      class="flex flex-col gap-0.5 rounded-lg border bg-background px-3 py-2"
    >
      <span class="text-xs text-muted-foreground">{{ label }}</span>
      <span
        :class="[
          'text-base font-semibold tabular-nums',
          label === 'Overdue' && count > 0 && 'text-destructive',
        ]"
        >{{ total }}</span
      >
      <span class="text-xs text-muted-foreground"
        >{{ count }} {{ count === 1 ? "invoice" : "invoices" }}</span
      >
    </div>
  </div>
</template>
