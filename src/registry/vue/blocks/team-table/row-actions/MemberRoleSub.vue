<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import RowMenuSub from "@/components/niko-table/components/RowMenuSub.vue"
import RowMenuSubContent from "@/components/niko-table/components/RowMenuSubContent.vue"
import RowMenuSubTrigger from "@/components/niko-table/components/RowMenuSubTrigger.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import { assignableRoles, type Member } from "../team-data"

const emit = defineEmits<{ select: [member: Member, role: Member["role"]] }>()
const member = useDataTableRow<Member>()
</script>

<template>
  <RowMenuSub>
    <RowMenuSubTrigger :disabled="member.role === 'owner'"
      >Role</RowMenuSubTrigger
    >
    <RowMenuSubContent>
      <RowMenuItem
        v-for="{ label, value } in assignableRoles"
        :key="value"
        :disabled="value === member.role"
        @select="emit('select', member, value as Member['role'])"
      >
        {{ label }}
      </RowMenuItem>
    </RowMenuSubContent>
  </RowMenuSub>
</template>
