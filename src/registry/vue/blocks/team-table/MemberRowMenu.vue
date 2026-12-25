<script setup lang="ts">
/**
 * What you can do with a member: behind the "…" button and on right-click. The
 * owner is never changed or removed.
 */
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import RowMenuSeparator from "@/components/niko-table/components/RowMenuSeparator.vue"
import RowMenuSub from "@/components/niko-table/components/RowMenuSub.vue"
import RowMenuSubContent from "@/components/niko-table/components/RowMenuSubContent.vue"
import RowMenuSubTrigger from "@/components/niko-table/components/RowMenuSubTrigger.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import { assignableRoles, type Member } from "./team-data"

const emit = defineEmits<{
  setRole: [member: Member, role: Member["role"]]
  resendInvite: [member: Member]
  toggleSuspended: [member: Member]
  remove: [members: Member[]]
}>()
const member = useDataTableRow<Member>()
</script>

<template>
  <RowMenuSub>
    <RowMenuSubTrigger :disabled="member.role === 'owner'">
      Role
    </RowMenuSubTrigger>
    <RowMenuSubContent>
      <RowMenuItem
        v-for="{ label, value } in assignableRoles"
        :key="value"
        :disabled="value === member.role"
        @select="emit('setRole', member, value as Member['role'])"
      >
        {{ label }}
      </RowMenuItem>
    </RowMenuSubContent>
  </RowMenuSub>
  <RowMenuItem
    :disabled="member.status !== 'invited'"
    @select="emit('resendInvite', member)"
  >
    Resend invite
  </RowMenuItem>
  <RowMenuItem
    :disabled="member.role === 'owner' || member.status === 'invited'"
    @select="emit('toggleSuspended', member)"
  >
    {{ member.status === "suspended" ? "Reactivate" : "Suspend" }}
  </RowMenuItem>
  <RowMenuSeparator />
  <RowMenuItem
    variant="destructive"
    :disabled="member.role === 'owner'"
    @select="emit('remove', [member])"
  >
    Remove member
  </RowMenuItem>
</template>
