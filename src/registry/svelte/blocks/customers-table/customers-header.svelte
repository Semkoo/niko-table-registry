<script lang="ts">
  /** The title, with totals that follow the filters. Buttons go inside. */
  import type { Snippet } from "svelte"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import type { Customer } from "./customers-data.js"
  import { money } from "./customers-format.js"

  let { children }: { children?: Snippet } = $props()

  const { table } = useDataTable<Customer>()
  const rows = $derived(table.getFilteredRowModel().rows)
  const mrr = $derived(rows.reduce((sum, row) => sum + row.original.mrr, 0))
</script>

<div class="flex flex-wrap items-start justify-between gap-3">
  <div class="flex flex-col gap-0.5">
    <h2 class="text-base font-semibold">Customers</h2>
    <p class="text-sm text-muted-foreground">
      {rows.length} customers · {money.format(mrr)} MRR
    </p>
  </div>
  <div class="flex items-center gap-2">{@render children?.()}</div>
</div>
