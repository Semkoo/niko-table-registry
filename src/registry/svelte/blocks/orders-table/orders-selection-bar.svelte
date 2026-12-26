<script lang="ts">
  /** Actions for the selected orders. Hidden while none are selected. */
  import PackageCheck from "@lucide/svelte/icons/package-check"
  import DataTableSelectionBar from "#lib/components/niko-table/components/data-table-selection-bar.svelte"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import type { Order } from "./orders-data.js"
  import { canShip } from "./orders-format.js"

  let { onShip }: { onShip?: (orders: Order[]) => void } = $props()

  const { table } = useDataTable<Order>()
  const selected = $derived(
    table.getFilteredSelectedRowModel().rows.map(row => row.original),
  )
  const shippable = $derived(selected.filter(canShip))

  function ship() {
    onShip?.(shippable)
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
    disabled={shippable.length === 0}
    onclick={ship}
  >
    <PackageCheck class="size-4" aria-hidden="true" />
    Mark {shippable.length} as shipped
  </Button>
</DataTableSelectionBar>
