<script lang="ts">
  /**
   * One status: a button to open it, how many invoices, and their total under
   * the Amount column. The cells before Amount are one wide cell.
   */
  import ChevronRight from "@lucide/svelte/icons/chevron-right"
  import { useDataTableGroupRow } from "#lib/components/niko-table/hooks/grouped-rows.svelte.js"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import { TableCell } from "#lib/components/ui/table/index.js"
  import type { Invoice, InvoiceStatus } from "./invoices-data.js"
  import { formatMoney, statusStyle } from "./invoices-format.js"

  const group = useDataTableGroupRow<Invoice>()
  const status = $derived(group.groupLabel as InvoiceStatus)

  const total = $derived(formatMoney(group.row.getValue<number>("amount")))
  const columnIds = $derived(
    group.row.getVisibleCells().map(cell => cell.column.id),
  )
  /** Where Amount is. It may be hidden: then the first cell is the whole row. */
  const amountAt = $derived(columnIds.indexOf("amount"))
  const after = $derived(columnIds.length - amountAt - 1)
</script>

<TableCell colspan={amountAt === -1 ? columnIds.length : amountAt}>
  <div class="flex items-center gap-2">
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-expanded={group.isExpanded}
      aria-label={`${group.isExpanded ? "Collapse" : "Expand"} the ${status} group`}
      onclick={group.toggle}
    >
      <ChevronRight
        class={[
          "size-3.5 transition-transform",
          group.isExpanded && "rotate-90",
        ]}
      />
    </Button>
    <Badge variant="outline" class={["capitalize", statusStyle[status]]}>
      {status}
    </Badge>
    <span class="text-xs text-muted-foreground">
      · {group.count}
      {group.count === 1 ? "invoice" : "invoices"}
    </span>
  </div>
</TableCell>
{#if amountAt !== -1}
  <TableCell class="text-right font-medium tabular-nums">{total}</TableCell>
  {#if after}
    <TableCell colspan={after} />
  {/if}
{/if}
