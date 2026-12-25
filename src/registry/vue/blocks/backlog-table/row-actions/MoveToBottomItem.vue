<script setup lang="ts">
import { computed } from "vue"
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import type { Issue } from "../backlog-data"

const emit = defineEmits<{ select: [issue: Issue] }>()
const issue = useDataTableRow<Issue>()
const { table } = useDataTable<Issue>()

// The last of all issues, not of those the filters leave.
const isLast = computed(
  () => table.getCoreRowModel().rows.at(-1)?.id === issue.value.key,
)
</script>

<template>
  <RowMenuItem :disabled="isLast" @select="emit('select', issue)">
    Move to bottom
  </RowMenuItem>
</template>
