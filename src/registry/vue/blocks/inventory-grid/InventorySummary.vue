<script setup lang="ts">
/** Totals of all products, which change as you type. */
import { computed } from "vue"
import type { GridRow } from "@/components/niko-table/grid/types/grid-cell"
import { summarize, usd } from "./inventory-format"

const props = defineProps<{ rows: GridRow[] }>()

const stats = computed(() => {
  const { products, lowStock, cents } = summarize(props.rows)
  return [
    { label: "Products", value: products },
    {
      label: "Low stock",
      value: lowStock,
      tone: lowStock > 0 && "text-warning",
    },
    { label: "Inventory value", value: usd.format(cents / 100) },
  ]
})
</script>

<template>
  <div class="flex gap-6">
    <div
      v-for="{ label, value, tone } in stats"
      :key="label"
      class="flex flex-col"
    >
      <span class="text-xs text-muted-foreground">{{ label }}</span>
      <span :class="['text-sm font-semibold tabular-nums', tone]">{{
        value
      }}</span>
    </div>
  </div>
</template>
