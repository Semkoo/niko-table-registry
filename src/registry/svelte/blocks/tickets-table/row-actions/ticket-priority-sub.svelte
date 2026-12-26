<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import RowMenuSub from "#lib/components/niko-table/components/row-menu-sub.svelte"
  import RowMenuSubContent from "#lib/components/niko-table/components/row-menu-sub-content.svelte"
  import RowMenuSubTrigger from "#lib/components/niko-table/components/row-menu-sub-trigger.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import { priorityOptions, type Ticket } from "../tickets-data.js"

  let {
    onSelect,
  }: { onSelect?: (ticket: Ticket, priority: Ticket["priority"]) => void } =
    $props()

  const ticket = useDataTableRow<Ticket>()
</script>

<RowMenuSub>
  <RowMenuSubTrigger>Priority</RowMenuSubTrigger>
  <RowMenuSubContent>
    {#each priorityOptions as { label, value } (value)}
      <RowMenuItem
        disabled={value === ticket.current.priority}
        onSelect={() => onSelect?.(ticket.current, value as Ticket["priority"])}
      >
        {label}
      </RowMenuItem>
    {/each}
  </RowMenuSubContent>
</RowMenuSub>
