<script setup lang="ts">
/** The title, with totals that follow the filters. Buttons go in the slot. */
import { computed } from "vue"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import type { Customer } from "./customers-data"
import { money } from "./customers-format"

const { table } = useDataTable<Customer>()
const rows = computed(() => table.getFilteredRowModel().rows)
const mrr = computed(() =>
  rows.value.reduce((sum, row) => sum + row.original.mrr, 0),
)
</script>

<template>
  <div class="flex flex-wrap items-start justify-between gap-3">
    <div class="flex flex-col gap-0.5">
      <h2 class="text-base font-semibold">Customers</h2>
      <p class="text-sm text-muted-foreground">
        {{ rows.length }} customers · {{ money.format(mrr) }} MRR
      </p>
    </div>
    <div class="flex items-center gap-2"><slot /></div>
  </div>
</template>
