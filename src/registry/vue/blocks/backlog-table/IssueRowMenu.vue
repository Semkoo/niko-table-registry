<script setup lang="ts">
/** What you can do with an issue: behind the "…" button and on right-click. */
import { computed } from "vue"
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import RowMenuSeparator from "@/components/niko-table/components/RowMenuSeparator.vue"
import RowMenuSub from "@/components/niko-table/components/RowMenuSub.vue"
import RowMenuSubContent from "@/components/niko-table/components/RowMenuSubContent.vue"
import RowMenuSubTrigger from "@/components/niko-table/components/RowMenuSubTrigger.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import { statusOptions, type Issue } from "./backlog-data"

const emit = defineEmits<{
  moveTo: [issue: Issue, edge: "top" | "bottom"]
  setStatus: [issue: Issue, status: Issue["status"]]
  remove: [issue: Issue]
}>()
const issue = useDataTableRow<Issue>()
const { table } = useDataTable<Issue>()

// The first and the last of all issues, not of those the filters leave.
const all = computed(() => table.getCoreRowModel().rows)
const isFirst = computed(() => all.value[0]?.id === issue.value.key)
const isLast = computed(() => all.value.at(-1)?.id === issue.value.key)
</script>

<template>
  <RowMenuItem :disabled="isFirst" @select="emit('moveTo', issue, 'top')">
    Move to top
  </RowMenuItem>
  <RowMenuItem :disabled="isLast" @select="emit('moveTo', issue, 'bottom')">
    Move to bottom
  </RowMenuItem>
  <RowMenuSub>
    <RowMenuSubTrigger>Status</RowMenuSubTrigger>
    <RowMenuSubContent>
      <RowMenuItem
        v-for="{ label, value } in statusOptions"
        :key="value"
        :disabled="value === issue.status"
        @select="emit('setStatus', issue, value as Issue['status'])"
      >
        {{ label }}
      </RowMenuItem>
    </RowMenuSubContent>
  </RowMenuSub>
  <RowMenuSeparator />
  <RowMenuItem variant="destructive" @select="emit('remove', issue)">
    Remove from sprint
  </RowMenuItem>
</template>
