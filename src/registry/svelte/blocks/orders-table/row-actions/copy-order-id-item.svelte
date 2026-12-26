<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import type { Order } from "../orders-data.js"

  let { onSelect }: { onSelect?: (order: Order) => void } = $props()

  const order = useDataTableRow<Order>()
</script>

<RowMenuItem onSelect={() => onSelect?.(order.current)}>
  Copy order ID
</RowMenuItem>
