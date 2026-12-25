<script setup lang="ts">
import { computed, shallowRef } from "vue"
import { ChevronRight, Inbox } from "@lucide/vue"
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
import DataTableEmptyDescription from "@/components/niko-table/components/DataTableEmptyDescription.vue"
import DataTableEmptyIcon from "@/components/niko-table/components/DataTableEmptyIcon.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTableEmptyTitle from "@/components/niko-table/components/DataTableEmptyTitle.vue"
import DataTableRowDndProvider from "@/components/niko-table/components/DataTableRowDndProvider.vue"
import DataTableRowDragHandle from "@/components/niko-table/components/DataTableRowDragHandle.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"

type Task = {
  id: string
  title: string
  status: "todo" | "in-progress" | "done" | "cancelled"
  priority: "low" | "medium" | "high"
}

const START: Task[] = [
  {
    id: "TASK-001",
    title: "Set up project repository",
    status: "done",
    priority: "high",
  },
  {
    id: "TASK-002",
    title: "Design database schema",
    status: "in-progress",
    priority: "high",
  },
  {
    id: "TASK-003",
    title: "Implement authentication",
    status: "todo",
    priority: "medium",
  },
  {
    id: "TASK-004",
    title: "Create API endpoints",
    status: "todo",
    priority: "medium",
  },
  {
    id: "TASK-005",
    title: "Write unit tests",
    status: "todo",
    priority: "low",
  },
  {
    id: "TASK-006",
    title: "Set up CI/CD pipeline",
    status: "cancelled",
    priority: "low",
  },
  {
    id: "TASK-007",
    title: "Deploy to staging",
    status: "todo",
    priority: "medium",
  },
  {
    id: "TASK-008",
    title: "Performance optimization",
    status: "in-progress",
    priority: "high",
  },
]
const tasks = shallowRef(START)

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
  { accessorKey: "status", header: "Status", size: 130 },
  { accessorKey: "priority", header: "Priority", size: 110 },
]

const summary = computed(() => ({
  "Total items": tasks.value.length,
  "Current order": tasks.value.map(task => task.id).join(" → "),
}))
</script>

<template>
  <div class="w-full space-y-4">
    <DataTableRoot :data="tasks" :columns="columns">
      <template #drag-header><span class="sr-only">Reorder</span></template>
      <template #drag-cell><DataTableRowDragHandle /></template>
      <template #order-cell="{ row }"
        ><span class="text-muted-foreground">{{
          row.index + 1
        }}</span></template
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
        <DataTable>
          <DataTableHeader />
          <DataTableBody>
            <DataTableEmptyBody>
              <DataTableEmptyMessage>
                <DataTableEmptyIcon
                  ><Inbox class="size-12"
                /></DataTableEmptyIcon>
                <DataTableEmptyTitle>No tasks found</DataTableEmptyTitle>
                <DataTableEmptyDescription
                  >There are no tasks to display at this
                  time.</DataTableEmptyDescription
                >
              </DataTableEmptyMessage>
            </DataTableEmptyBody>
          </DataTableBody>
        </DataTable>
      </DataTableRowDndProvider>
    </DataTableRoot>

    <Card>
      <CardHeader>
        <CardTitle>Current Row Order</CardTitle>
        <CardDescription
          >Drag rows to reorder. The order is tracked in state.</CardDescription
        >
        <CardAction>
          <Button variant="outline" size="sm" @click="tasks = START"
            >Reset order</Button
          >
        </CardAction>
      </CardHeader>
      <CardContent class="space-y-4 text-xs">
        <dl
          class="grid grid-cols-[auto_1fr] gap-2 [&_dt]:font-medium [&_dt]:text-muted-foreground"
        >
          <template v-for="(value, name) in summary" :key="name">
            <dt>{{ name }}:</dt>
            <dd class="text-right">{{ value }}</dd>
          </template>
        </dl>
        <Collapsible class="border-t pt-4">
          <CollapsibleTrigger
            class="flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground aria-expanded:[&>svg]:rotate-90"
          >
            <ChevronRight class="size-3.5 transition-transform" />
            View full state
          </CollapsibleTrigger>
          <CollapsibleContent>
            <pre class="mt-4 overflow-auto rounded bg-muted p-2">{{
              tasks.map(({ id, title }) => ({ id, title }))
            }}</pre>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  </div>
</template>
