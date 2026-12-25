<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import { CURRENT_AGENT, type Ticket } from "../tickets-data"

const emit = defineEmits<{ select: [ticket: Ticket] }>()
const ticket = useDataTableRow<Ticket>()
</script>

<template>
  <RowMenuItem
    :disabled="ticket.assignee === CURRENT_AGENT || ticket.status === 'solved'"
    @select="emit('select', ticket)"
  >
    Assign to me
  </RowMenuItem>
</template>
