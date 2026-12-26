<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import type { Shipment } from "../shipments-data.js"

  let { onSelect }: { onSelect?: (shipment: Shipment) => void } = $props()

  const shipment = useDataTableRow<Shipment>()
</script>

<RowMenuItem
  variant="destructive"
  disabled={shipment.current.status === "delivered" ||
    shipment.current.status === "exception"}
  onSelect={() => onSelect?.(shipment.current)}
>
  Flag exception
</RowMenuItem>
