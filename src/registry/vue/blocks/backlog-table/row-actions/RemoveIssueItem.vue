<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { Issue } from "../backlog-data"

const emit = defineEmits<{ select: [issue: Issue] }>()
const issue = useDataTableRow<Issue>()
</script>

<template>
  <RowMenuItem variant="destructive" @select="emit('select', issue)">
    Remove from sprint
  </RowMenuItem>
</template>
