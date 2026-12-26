<script lang="ts">
  /** The title, and what is waiting in the whole inbox. */
  import { slaState, type Ticket } from "./tickets-data.js"

  let { tickets }: { tickets: Ticket[] } = $props()

  const open = $derived(tickets.filter(({ status }) => status !== "solved"))
  const breached = $derived(
    open.filter(ticket => slaState(ticket) === "breached").length,
  )
  const unassigned = $derived(open.filter(({ assignee }) => !assignee).length)
</script>

<div class="flex flex-col gap-0.5">
  <h2 class="text-base font-semibold">Support inbox</h2>
  <p class="text-sm text-muted-foreground">
    {open.length} open ·
    <span class={[breached > 0 && "text-destructive"]}>
      {breached} past SLA
    </span>
    · {unassigned} unassigned
  </p>
</div>
