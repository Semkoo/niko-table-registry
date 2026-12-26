<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import type { Ticket } from "../tickets-data.js"

  let { onSelect }: { onSelect?: (ticket: Ticket) => void } = $props()

  const ticket = useDataTableRow<Ticket>()
</script>

<RowMenuItem
  disabled={ticket.current.status === "solved"}
  onSelect={() => onSelect?.(ticket.current)}
>
  Mark as solved
</RowMenuItem>
