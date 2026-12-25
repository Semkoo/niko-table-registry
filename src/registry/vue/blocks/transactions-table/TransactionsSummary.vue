<script setup lang="ts">
/** The totals the server sends: for every match, not only the rows loaded. */
import { computed } from "vue"
import type { TransactionPage } from "./transactions-data"
import { formatMoney, formatSigned } from "./transactions-format"

const props = defineProps<{ page: TransactionPage }>()

const stats = computed(() => [
  {
    label: "Money in",
    value: formatSigned(props.page.moneyIn),
    tone: "text-success",
  },
  { label: "Money out", value: formatSigned(props.page.moneyOut) },
  { label: "Current balance", value: formatMoney(props.page.balance) },
])
</script>

<template>
  <div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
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
