<script lang="ts">
  import ChevronRight from "@lucide/svelte/icons/chevron-right"
  import Inbox from "@lucide/svelte/icons/inbox"
  import DataTableColumnDndProvider from "#lib/components/niko-table/components/data-table-column-dnd-provider.svelte"
  import DataTableColumnResize from "#lib/components/niko-table/components/data-table-column-resize.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/data-table-empty-description.svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/data-table-empty-filtered-message.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/data-table-empty-icon.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/data-table-empty-title.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/data-table-search-filter.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/data-table-toolbar-section.svelte"
  import DataTableViewDndMenu from "#lib/components/niko-table/components/data-table-view-dnd-menu.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import type {
    DataTableColumns,
    GlobalFilter,
  } from "#lib/components/niko-table/types.js"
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

  type Employee = {
    id: string
    name: string
    department: string
    role: string
    location: string
    status: "active" | "on-leave" | "remote"
  }

  const employees: Employee[] = [
    {
      id: "EMP-001",
      name: "Alice Johnson",
      department: "Engineering",
      role: "Senior Developer",
      location: "New York",
      status: "active",
    },
    {
      id: "EMP-002",
      name: "Bob Smith",
      department: "Design",
      role: "UI Designer",
      location: "San Francisco",
      status: "remote",
    },
    {
      id: "EMP-003",
      name: "Carol Williams",
      department: "Marketing",
      role: "Marketing Lead",
      location: "Chicago",
      status: "active",
    },
    {
      id: "EMP-004",
      name: "David Brown",
      department: "Engineering",
      role: "Backend Developer",
      location: "Austin",
      status: "on-leave",
    },
    {
      id: "EMP-005",
      name: "Eva Martinez",
      department: "Product",
      role: "Product Manager",
      location: "Seattle",
      status: "active",
    },
    {
      id: "EMP-006",
      name: "Frank Lee",
      department: "Engineering",
      role: "DevOps Engineer",
      location: "Denver",
      status: "remote",
    },
    {
      id: "EMP-007",
      name: "Grace Kim",
      department: "Design",
      role: "UX Researcher",
      location: "Portland",
      status: "active",
    },
    {
      id: "EMP-008",
      name: "Henry Davis",
      department: "Sales",
      role: "Account Executive",
      location: "Boston",
      status: "active",
    },
  ]

  const STATUS = {
    active: "default",
    remote: "secondary",
    "on-leave": "outline",
  } as const

  const columns: DataTableColumns<Employee> = [
    { accessorKey: "id", header: "Employee ID", size: 120 },
    { accessorKey: "name", header: "Name", size: 160 },
    { accessorKey: "department", header: "Department", size: 140 },
    { accessorKey: "role", header: "Role", size: 170 },
    { accessorKey: "location", header: "Location", size: 140 },
    { accessorKey: "status", header: "Status", size: 110 },
  ]

  // Empty: the order of `columns`.
  let columnOrder = $state<string[]>([])
  let columnVisibility = $state<Record<string, boolean>>({})
  let globalFilter = $state<GlobalFilter>("")

  function reset() {
    columnOrder = []
    columnVisibility = {}
    globalFilter = ""
  }

  const summary = $derived({
    "Total columns": columns.length,
    "Current order": columnOrder.join(" → ") || "As in the code",
    Hidden:
      Object.entries(columnVisibility)
        .flatMap(([id, isOn]) => (isOn ? [] : [id]))
        .join(", ") || "None",
    Search: globalFilter || "None",
  })
</script>

<div class="w-full space-y-4">
  <DataTableRoot
    bind:columnOrder
    bind:columnVisibility
    bind:globalFilter
    data={employees}
    {columns}
  >
    {#snippet nameCell({ row })}
      <span class="font-medium">{row.original.name}</span>
    {/snippet}
    {#snippet statusCell({ row })}
      <Badge variant={STATUS[row.original.status]}>{row.original.status}</Badge>
    {/snippet}

    <DataTableColumnResize />
    <!-- Drag a header, or a column in the view menu: both change the same order. -->
    <DataTableToolbarSection class="justify-between">
      <DataTableSearchFilter placeholder="Search employees..." />
      <DataTableViewDndMenu onReset={reset} />
    </DataTableToolbarSection>
    <DataTableColumnDndProvider>
      <DataTable>
        <DataTableHeader />
        <DataTableBody>
          <DataTableEmptyBody>
            <DataTableEmptyFilteredMessage>
              <DataTableEmptyIcon><Inbox class="size-12" /></DataTableEmptyIcon>
              <DataTableEmptyTitle>No matches found</DataTableEmptyTitle>
              <DataTableEmptyDescription>
                Try a different search.
              </DataTableEmptyDescription>
            </DataTableEmptyFilteredMessage>
          </DataTableEmptyBody>
        </DataTableBody>
      </DataTable>
    </DataTableColumnDndProvider>
  </DataTableRoot>

  <Card>
    <CardHeader>
      <CardTitle>Column DnD State</CardTitle>
      <CardDescription>
        Header drag, view-menu drag, visibility and search, all live.
      </CardDescription>
      <CardAction>
        <Button type="button" variant="outline" size="sm" onclick={reset}>
          Reset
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
              { columnOrder, columnVisibility, globalFilter },
              null,
              2,
            )}</pre>
        </CollapsibleContent>
      </Collapsible>
    </CardContent>
  </Card>
</div>
