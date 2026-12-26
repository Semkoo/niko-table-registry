<script lang="ts">
  /** Actions for the selected invoices. Hidden while none are selected. */
  import CheckCheck from "@lucide/svelte/icons/check-check"
  import DataTableSelectionBar from "#lib/components/niko-table/components/data-table-selection-bar.svelte"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import { canMarkPaid, type Invoice } from "./invoices-data.js"

  let { onMarkPaid }: { onMarkPaid?: (invoices: Invoice[]) => void } = $props()

  const { table } = useDataTable<Invoice>()
  const selected = $derived(
    table.getFilteredSelectedRowModel().rows.map(row => row.original),
  )
  const payable = $derived(selected.filter(canMarkPaid))

  function markPaid() {
    onMarkPaid?.(payable)
    table.resetRowSelection()
  }
</script>

<DataTableSelectionBar
  selectedCount={selected.length}
  onClear={() => table.resetRowSelection()}
>
  <Button
    type="button"
    size="sm"
    variant="outline"
    disabled={payable.length === 0}
    onclick={markPaid}
  >
    <CheckCheck class="size-4" aria-hidden="true" />
    Mark as paid
  </Button>
</DataTableSelectionBar>
