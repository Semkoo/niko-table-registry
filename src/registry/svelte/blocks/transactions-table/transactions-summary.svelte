<script lang="ts">
  /** The totals the server sends: for every match, not only the rows loaded. */
  import type { TransactionPage } from "./transactions-data.js"
  import { formatMoney, formatSigned } from "./transactions-format.js"

  let { page }: { page: TransactionPage } = $props()

  const stats = $derived([
    {
      label: "Money in",
      value: formatSigned(page.moneyIn),
      tone: "text-success",
    },
    { label: "Money out", value: formatSigned(page.moneyOut) },
    { label: "Current balance", value: formatMoney(page.balance) },
  ])
</script>

<div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
  {#each stats as { label, value, tone } (label)}
    <div
      class="flex flex-col gap-0.5 rounded-lg border bg-background px-3 py-2"
    >
      <span class="text-xs text-muted-foreground">{label}</span>
      <span class={["text-base font-semibold tabular-nums", tone]}>
        {value}
      </span>
    </div>
  {/each}
</div>
