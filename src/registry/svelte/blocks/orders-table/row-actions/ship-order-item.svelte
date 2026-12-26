<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import type { Order } from "../orders-data.js"
  import { canShip } from "../orders-format.js"

  let { onSelect }: { onSelect?: (order: Order) => void } = $props()

  const order = useDataTableRow<Order>()
</script>

<RowMenuItem
  disabled={!canShip(order.current)}
  onSelect={() => onSelect?.(order.current)}
>
  Mark as shipped
</RowMenuItem>
