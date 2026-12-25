<script setup lang="ts">
/** What you can do with a ticket: behind the "…" button and on right-click. */
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import RowMenuSeparator from "@/components/niko-table/components/RowMenuSeparator.vue"
import RowMenuSub from "@/components/niko-table/components/RowMenuSub.vue"
import RowMenuSubContent from "@/components/niko-table/components/RowMenuSubContent.vue"
import RowMenuSubTrigger from "@/components/niko-table/components/RowMenuSubTrigger.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import { CURRENT_AGENT, priorityOptions, type Ticket } from "./tickets-data"

const emit = defineEmits<{
  assignToMe: [tickets: Ticket[]]
  setPriority: [ticket: Ticket, priority: Ticket["priority"]]
  solve: [tickets: Ticket[]]
}>()
const ticket = useDataTableRow<Ticket>()
</script>

<template>
  <RowMenuItem
    :disabled="ticket.assignee === CURRENT_AGENT || ticket.status === 'solved'"
    @select="emit('assignToMe', [ticket])"
  >
    Assign to me
  </RowMenuItem>
  <RowMenuSub>
    <RowMenuSubTrigger>Priority</RowMenuSubTrigger>
    <RowMenuSubContent>
      <RowMenuItem
        v-for="{ label, value } in priorityOptions"
        :key="value"
        :disabled="value === ticket.priority"
        @select="emit('setPriority', ticket, value as Ticket['priority'])"
      >
        {{ label }}
      </RowMenuItem>
    </RowMenuSubContent>
  </RowMenuSub>
  <RowMenuSeparator />
  <RowMenuItem
    :disabled="ticket.status === 'solved'"
    @select="emit('solve', [ticket])"
  >
    Mark as solved
  </RowMenuItem>
</template>
