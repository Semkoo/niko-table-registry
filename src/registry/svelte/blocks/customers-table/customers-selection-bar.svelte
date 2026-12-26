<script lang="ts">
  /** Actions for the selected customers. Hidden while none are selected. */
  import Mail from "@lucide/svelte/icons/mail"
  import DataTableSelectionBar from "#lib/components/niko-table/components/data-table-selection-bar.svelte"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import type { Customer } from "./customers-data.js"

  let { onEmail }: { onEmail?: (customers: Customer[]) => void } = $props()

  const { table } = useDataTable<Customer>()
  const selected = $derived(
    table.getFilteredSelectedRowModel().rows.map(row => row.original),
  )

  function email() {
    onEmail?.(selected)
    table.resetRowSelection()
  }
</script>

<DataTableSelectionBar
  selectedCount={selected.length}
  onClear={() => table.resetRowSelection()}
>
  <Button type="button" size="sm" variant="outline" onclick={email}>
    <Mail class="size-4" aria-hidden="true" />
    Email selected
  </Button>
</DataTableSelectionBar>
