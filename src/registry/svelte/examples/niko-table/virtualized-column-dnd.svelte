<script lang="ts" module>
  type Employee = {
    id: string
    name: string
    email: string
    department: string
    role: string
    location: string
    status: "active" | "on-leave" | "remote"
    salary: number
  }

  const FIRST_NAMES = [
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
    "Karen",
    "Leo",
    "Mia",
    "Noah",
    "Olivia",
    "Paul",
    "Quinn",
    "Ruby",
    "Sam",
    "Tina",
  ]
  const LAST_NAMES = [
    "Johnson",
    "Smith",
    "Williams",
    "Brown",
    "Martinez",
    "Lee",
    "Kim",
    "Davis",
    "Wilson",
    "Taylor",
    "Anderson",
    "Thomas",
    "Jackson",
    "White",
    "Harris",
  ]
  const DEPARTMENTS = [
    "Engineering",
    "Design",
    "Marketing",
    "Sales",
    "Product",
    "HR",
    "Finance",
    "Operations",
  ]
  const ROLES = [
    "Senior Developer",
    "UI Designer",
    "Marketing Lead",
    "Backend Developer",
    "Product Manager",
    "DevOps Engineer",
    "UX Researcher",
    "Account Executive",
    "Data Analyst",
    "QA Engineer",
  ]
  const LOCATIONS = [
    "New York",
    "San Francisco",
    "Chicago",
    "Austin",
    "Seattle",
    "Denver",
    "Portland",
    "Boston",
    "Miami",
    "Atlanta",
  ]
  const STATUSES = ["active", "on-leave", "remote"] as const

  const pick = <T,>(list: readonly T[], i: number) => list[i % list.length] as T

  const employees = Array.from({ length: 500 }, (_, i): Employee => {
    const first = pick(FIRST_NAMES, i)
    const last = pick(LAST_NAMES, i * 3)
    return {
      id: `EMP-${String(i + 1).padStart(4, "0")}`,
      name: `${first} ${last}`,
      email: `${first}.${last}${i}@company.com`.toLowerCase(),
      department: pick(DEPARTMENTS, i),
      role: pick(ROLES, i * 5),
      location: pick(LOCATIONS, i * 7),
      status: pick(STATUSES, i),
      salary: 50_000 + ((i * 1337) % 100_000),
    }
  })
</script>

<script lang="ts">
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
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/data-table-virtualized-body.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Badge } from "#lib/components/ui/badge/index.js"

  const STATUS = {
    active: "default",
    remote: "secondary",
    "on-leave": "outline",
  } as const

  const columns: DataTableColumns<Employee> = [
    { accessorKey: "id", header: "Employee ID", size: 120 },
    { accessorKey: "name", header: "Name", size: 170 },
    { accessorKey: "email", header: "Email", size: 250 },
    { accessorKey: "department", header: "Department", size: 140 },
    { accessorKey: "role", header: "Role", size: 170 },
    { accessorKey: "location", header: "Location", size: 140 },
    { accessorKey: "status", header: "Status", size: 110 },
    { accessorKey: "salary", header: "Salary", size: 120 },
  ]

  // Empty: the order of `columns`.
  let columnOrder = $state<string[]>([])
</script>

<DataTableRoot bind:columnOrder data={employees} {columns}>
  {#snippet nameCell({ row })}
    <span class="font-medium">{row.original.name}</span>
  {/snippet}
  {#snippet emailCell({ row })}
    <span class="text-muted-foreground">{row.original.email}</span>
  {/snippet}
  {#snippet statusCell({ row })}
    <Badge variant={STATUS[row.original.status]}>{row.original.status}</Badge>
  {/snippet}
  {#snippet salaryCell({ row })}
    <span class="font-mono">
      ${row.original.salary.toLocaleString("en-US")}
    </span>
  {/snippet}

  <DataTableColumnResize />
  <!-- Drag a header, or a column in the view menu: both change the same order. -->
  <DataTableToolbarSection class="justify-between">
    <DataTableSearchFilter placeholder="Search employees..." />
    <DataTableViewDndMenu onReset={() => (columnOrder = [])} />
  </DataTableToolbarSection>
  <DataTableColumnDndProvider>
    <!-- It needs a height: without one every row is in view. -->
    <DataTable height={500}>
      <DataTableHeader />
      <DataTableVirtualizedBody estimateSize={39}>
        <DataTableEmptyBody>
          <DataTableEmptyFilteredMessage>
            <DataTableEmptyIcon><Inbox class="size-12" /></DataTableEmptyIcon>
            <DataTableEmptyTitle>No matches found</DataTableEmptyTitle>
            <DataTableEmptyDescription>
              Try a different search.
            </DataTableEmptyDescription>
          </DataTableEmptyFilteredMessage>
        </DataTableEmptyBody>
      </DataTableVirtualizedBody>
    </DataTable>
  </DataTableColumnDndProvider>
</DataTableRoot>
