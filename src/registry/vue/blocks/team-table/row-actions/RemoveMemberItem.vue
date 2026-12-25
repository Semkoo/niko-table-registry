<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { Member } from "../team-data"

const emit = defineEmits<{ select: [member: Member] }>()
const member = useDataTableRow<Member>()
</script>

<template>
  <RowMenuItem
    variant="destructive"
    :disabled="member.role === 'owner'"
    @select="emit('select', member)"
  >
    Remove member
  </RowMenuItem>
</template>
