<script lang="ts">
  /** Totals of all products, which change as you type. */
  import type { GridRow } from "#lib/components/niko-table/grid/types/grid-cell.js"
  import { summarize, usd } from "./inventory-format.js"

  let { rows }: { rows: GridRow[] } = $props()

  const stats = $derived.by(() => {
    const { products, lowStock, cents } = summarize(rows)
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

<div class="flex gap-6">
  {#each stats as { label, value, tone } (label)}
    <div class="flex flex-col">
      <span class="text-xs text-muted-foreground">{label}</span>
      <span class={["text-sm font-semibold tabular-nums", tone]}>{value}</span>
    </div>
  {/each}
</div>
