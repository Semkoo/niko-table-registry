<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import { CURRENT_AGENT, type Ticket } from "../tickets-data.js"

  let { onSelect }: { onSelect?: (ticket: Ticket) => void } = $props()

  const ticket = useDataTableRow<Ticket>()
</script>

<RowMenuItem
  disabled={ticket.current.assignee === CURRENT_AGENT ||
    ticket.current.status === "solved"}
  onSelect={() => onSelect?.(ticket.current)}
>
  Assign to me
</RowMenuItem>
