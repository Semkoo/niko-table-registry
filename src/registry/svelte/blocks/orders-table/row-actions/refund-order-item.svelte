<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import type { Order } from "../orders-data.js"

  let { onSelect }: { onSelect?: (order: Order) => void } = $props()

  const order = useDataTableRow<Order>()
</script>

<RowMenuItem
  variant="destructive"
  disabled={order.current.payment !== "paid"}
  onSelect={() => onSelect?.(order.current)}
>
  Refund order
</RowMenuItem>
