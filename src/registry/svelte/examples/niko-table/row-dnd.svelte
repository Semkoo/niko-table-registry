<script lang="ts">
  import ChevronRight from "@lucide/svelte/icons/chevron-right"
  import Inbox from "@lucide/svelte/icons/inbox"
  import DataTableColumnResize from "#lib/components/niko-table/components/data-table-column-resize.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/data-table-empty-description.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/data-table-empty-icon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/data-table-empty-message.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/data-table-empty-title.svelte"
  import DataTableRowDndProvider from "#lib/components/niko-table/components/data-table-row-dnd-provider.svelte"
  import DataTableRowDragHandle from "#lib/components/niko-table/components/data-table-row-drag-handle.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from "#lib/components/ui/card/index.js"
  import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
  } from "#lib/components/ui/collapsible/index.js"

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
    { accessorKey: "status", header: "Status", size: 130 },
    { accessorKey: "priority", header: "Priority", size: 110 },
  ]

  const summary = $derived({
    "Total items": tasks.length,
    "Current order": tasks.map(task => task.id).join(" → "),
  })
</script>

<div class="w-full space-y-4">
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
      <DataTable>
        <DataTableHeader />
        <DataTableBody>
          <DataTableEmptyBody>
            <DataTableEmptyMessage>
              <DataTableEmptyIcon><Inbox class="size-12" /></DataTableEmptyIcon>
              <DataTableEmptyTitle>No tasks found</DataTableEmptyTitle>
              <DataTableEmptyDescription>
                There are no tasks to display at this time.
              </DataTableEmptyDescription>
            </DataTableEmptyMessage>
          </DataTableEmptyBody>
        </DataTableBody>
      </DataTable>
    </DataTableRowDndProvider>
  </DataTableRoot>

  <Card>
    <CardHeader>
      <CardTitle>Current Row Order</CardTitle>
      <CardDescription>
        Drag rows to reorder. The order is tracked in state.
      </CardDescription>
      <CardAction>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onclick={() => (tasks = START)}
        >
          Reset order
        </Button>
      </CardAction>
    </CardHeader>
    <CardContent class="space-y-4 text-xs">
      <dl
        class="grid grid-cols-[auto_1fr] gap-2 [&_dt]:font-medium [&_dt]:text-muted-foreground"
      >
        {#each Object.entries(summary) as [name, value] (name)}
          <dt>{name}:</dt>
          <dd class="text-right">{value}</dd>
        {/each}
      </dl>
      <Collapsible class="border-t pt-4">
        <CollapsibleTrigger
          class="flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground aria-expanded:[&>svg]:rotate-90"
        >
          <ChevronRight class="size-3.5 transition-transform" />
          View full state
        </CollapsibleTrigger>
        <CollapsibleContent>
          <pre class="mt-4 overflow-auto rounded bg-muted p-2">{JSON.stringify(
              tasks.map(({ id, title }) => ({ id, title })),
              null,
              2,
            )}</pre>
        </CollapsibleContent>
      </Collapsible>
    </CardContent>
  </Card>
</div>
