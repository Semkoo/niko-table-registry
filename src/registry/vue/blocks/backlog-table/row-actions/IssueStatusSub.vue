<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import RowMenuSub from "@/components/niko-table/components/RowMenuSub.vue"
import RowMenuSubContent from "@/components/niko-table/components/RowMenuSubContent.vue"
import RowMenuSubTrigger from "@/components/niko-table/components/RowMenuSubTrigger.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import { statusOptions, type Issue } from "../backlog-data"

const emit = defineEmits<{ select: [issue: Issue, status: Issue["status"]] }>()
const issue = useDataTableRow<Issue>()
</script>

<template>
  <RowMenuSub>
    <RowMenuSubTrigger>Status</RowMenuSubTrigger>
    <RowMenuSubContent>
      <RowMenuItem
        v-for="{ label, value } in statusOptions"
        :key="value"
        :disabled="value === issue.status"
        @select="emit('select', issue, value as Issue['status'])"
      >
        {{ label }}
      </RowMenuItem>
    </RowMenuSubContent>
  </RowMenuSub>
</template>
