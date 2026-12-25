<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { Ticket } from "../tickets-data"

const emit = defineEmits<{ select: [ticket: Ticket] }>()
const ticket = useDataTableRow<Ticket>()
</script>

<template>
  <RowMenuItem
    :disabled="ticket.status === 'solved'"
    @select="emit('select', ticket)"
  >
    Mark as solved
  </RowMenuItem>
</template>
