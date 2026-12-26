<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { Member } from "../team-data"

const emit = defineEmits<{ select: [member: Member] }>()
const member = useDataTableRow<Member>()
</script>

<template>
  <RowMenuItem
    :disabled="member.role === 'owner' || member.status === 'invited'"
    @select="emit('select', member)"
  >
    {{ member.status === "suspended" ? "Reactivate" : "Suspend" }}
  </RowMenuItem>
</template>
