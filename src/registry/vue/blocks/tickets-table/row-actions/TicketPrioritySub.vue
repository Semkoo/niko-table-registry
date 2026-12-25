<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import RowMenuSub from "@/components/niko-table/components/RowMenuSub.vue"
import RowMenuSubContent from "@/components/niko-table/components/RowMenuSubContent.vue"
import RowMenuSubTrigger from "@/components/niko-table/components/RowMenuSubTrigger.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import { priorityOptions, type Ticket } from "../tickets-data"

const emit = defineEmits<{
  select: [ticket: Ticket, priority: Ticket["priority"]]
}>()
const ticket = useDataTableRow<Ticket>()
</script>

<template>
  <RowMenuSub>
    <RowMenuSubTrigger>Priority</RowMenuSubTrigger>
    <RowMenuSubContent>
      <RowMenuItem
        v-for="{ label, value } in priorityOptions"
        :key="value"
        :disabled="value === ticket.priority"
        @select="emit('select', ticket, value as Ticket['priority'])"
      >
        {{ label }}
      </RowMenuItem>
    </RowMenuSubContent>
  </RowMenuSub>
</template>
