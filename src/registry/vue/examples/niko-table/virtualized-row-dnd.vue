<script setup lang="ts">
import { shallowRef } from "vue"
import { Inbox } from "@lucide/vue"
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
import DataTableEmptyDescription from "@/components/niko-table/components/DataTableEmptyDescription.vue"
import DataTableEmptyIcon from "@/components/niko-table/components/DataTableEmptyIcon.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTableEmptyTitle from "@/components/niko-table/components/DataTableEmptyTitle.vue"
import DataTableRowDndProvider from "@/components/niko-table/components/DataTableRowDndProvider.vue"
import DataTableRowDragHandle from "@/components/niko-table/components/DataTableRowDragHandle.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import DataTableVirtualizedBody from "@/components/niko-table/core/DataTableVirtualizedBody.vue"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"

type Task = {
  id: string
  title: string
  status: "todo" | "in-progress" | "done" | "cancelled"
  priority: "low" | "medium" | "high"
  assignee: string
}

const TITLES = [
  "Set up project repository",
  "Design database schema",
  "Implement authentication",
  "Create API endpoints",
  "Write unit tests",
  "Set up CI/CD pipeline",
  "Deploy to staging",
  "Performance optimization",
  "Code review",
  "Update documentation",
  "Fix login bug",
  "Add search feature",
  "Refactor user module",
  "Create dashboard",
  "Implement caching",
  "Add error handling",
  "Set up monitoring",
  "Write integration tests",
  "Optimize queries",
  "Add pagination",
]
const STATUSES = ["todo", "in-progress", "done", "cancelled"] as const
const PRIORITIES = ["low", "medium", "high"] as const
const ASSIGNEES = [
  "Alice",
  "Bob",
  "Carol",
  "David",
  "Eva",
  "Frank",
  "Grace",
  "Henry",
  "Ivy",
  "Jack",
]

const pick = <T,>(list: readonly T[], i: number) => list[i % list.length] as T

const tasks = shallowRef(
  Array.from({ length: 500 }, (_, i): Task => ({
    id: `TASK-${String(i + 1).padStart(4, "0")}`,
    title: pick(TITLES, i),
    status: pick(STATUSES, i),
    priority: pick(PRIORITIES, i),
    assignee: pick(ASSIGNEES, i),
  })),
)

const STATUS = {
  done: "default",
  "in-progress": "secondary",
  todo: "outline",
  cancelled: "destructive",
} as const
const PRIORITY = {
  high: "destructive",
  medium: "secondary",
  low: "outline",
} as const

const columns: DataTableColumns<Task> = [
  { id: "drag", size: 40, enableHiding: false, enableResizing: false },
  { id: "order", header: "#", size: 50, enableResizing: false },
  { accessorKey: "id", header: "Task ID", size: 110 },
  { accessorKey: "title", header: "Title", size: 240 },
  { accessorKey: "assignee", header: "Assignee", size: 120 },
  { accessorKey: "status", header: "Status", size: 130 },
  { accessorKey: "priority", header: "Priority", size: 110 },
]
</script>

<template>
  <DataTableRoot :data="tasks" :columns="columns">
    <template #drag-header><span class="sr-only">Reorder</span></template>
    <template #drag-cell><DataTableRowDragHandle /></template>
    <template #order-cell="{ row }"
      ><span class="text-muted-foreground">{{ row.index + 1 }}</span></template
    >
    <template #status-cell="{ row }"
      ><Badge :variant="STATUS[row.original.status]">{{
        row.original.status
      }}</Badge></template
    >
    <template #priority-cell="{ row }"
      ><Badge :variant="PRIORITY[row.original.priority]">{{
        row.original.priority
      }}</Badge></template
    >

    <DataTableColumnResize />
    <DataTableRowDndProvider v-model="tasks">
      <!-- It needs a height: without one every row is in view. -->
      <DataTable :height="500">
        <DataTableHeader />
        <DataTableVirtualizedBody :estimate-size="49">
          <DataTableEmptyBody>
            <DataTableEmptyMessage>
              <DataTableEmptyIcon><Inbox class="size-12" /></DataTableEmptyIcon>
              <DataTableEmptyTitle>No tasks found</DataTableEmptyTitle>
              <DataTableEmptyDescription
                >There are no tasks to display at this
                time.</DataTableEmptyDescription
              >
            </DataTableEmptyMessage>
          </DataTableEmptyBody>
        </DataTableVirtualizedBody>
      </DataTable>
    </DataTableRowDndProvider>
  </DataTableRoot>
</template>
