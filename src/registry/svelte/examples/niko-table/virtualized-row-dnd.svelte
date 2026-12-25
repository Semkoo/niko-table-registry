<script lang="ts" module>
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

  const START = Array.from({ length: 500 }, (_, i): Task => ({
    id: `TASK-${String(i + 1).padStart(4, "0")}`,
    title: pick(TITLES, i),
    status: pick(STATUSES, i),
    priority: pick(PRIORITIES, i),
    assignee: pick(ASSIGNEES, i),
  }))
</script>

<script lang="ts">
  import Inbox from "@lucide/svelte/icons/inbox"
  import DataTableColumnResize from "#lib/components/niko-table/components/DataTableColumnResize.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/DataTableEmptyDescription.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/DataTableEmptyIcon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/DataTableEmptyMessage.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/DataTableEmptyTitle.svelte"
  import DataTableRowDndProvider from "#lib/components/niko-table/components/DataTableRowDndProvider.svelte"
  import DataTableRowDragHandle from "#lib/components/niko-table/components/DataTableRowDragHandle.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/DataTableEmptyBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/DataTableVirtualizedBody.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Badge } from "#lib/components/ui/badge/index.js"

  let tasks = $state.raw(START)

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

<DataTableRoot data={tasks} {columns}>
  {#snippet dragHeader()}<span class="sr-only">Reorder</span>{/snippet}
  {#snippet dragCell()}<DataTableRowDragHandle />{/snippet}
  {#snippet orderCell({ row })}
    <span class="text-muted-foreground">{row.index + 1}</span>
  {/snippet}
  {#snippet statusCell({ row })}
    <Badge variant={STATUS[row.original.status]}>{row.original.status}</Badge>
  {/snippet}
  {#snippet priorityCell({ row })}
    <Badge variant={PRIORITY[row.original.priority]}>
      {row.original.priority}
    </Badge>
  {/snippet}

  <DataTableColumnResize />
  <DataTableRowDndProvider bind:data={tasks}>
    <!-- It needs a height: without one every row is in view. -->
    <DataTable height={500}>
      <DataTableHeader />
      <DataTableVirtualizedBody estimateSize={49}>
        <DataTableEmptyBody>
          <DataTableEmptyMessage>
            <DataTableEmptyIcon><Inbox class="size-12" /></DataTableEmptyIcon>
            <DataTableEmptyTitle>No tasks found</DataTableEmptyTitle>
            <DataTableEmptyDescription>
              There are no tasks to display at this time.
            </DataTableEmptyDescription>
          </DataTableEmptyMessage>
        </DataTableEmptyBody>
      </DataTableVirtualizedBody>
    </DataTable>
  </DataTableRowDndProvider>
</DataTableRoot>
