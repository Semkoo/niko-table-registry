<script setup lang="ts">
import { ref } from "vue"
import { Inbox } from "@lucide/vue"
import DataTableColumnDndProvider from "@/components/niko-table/components/DataTableColumnDndProvider.vue"
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
import DataTableEmptyDescription from "@/components/niko-table/components/DataTableEmptyDescription.vue"
import DataTableEmptyIcon from "@/components/niko-table/components/DataTableEmptyIcon.vue"
import DataTableEmptyFilteredMessage from "@/components/niko-table/components/DataTableEmptyFilteredMessage.vue"
import DataTableEmptyTitle from "@/components/niko-table/components/DataTableEmptyTitle.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTableViewDndMenu from "@/components/niko-table/components/DataTableViewDndMenu.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import DataTableVirtualizedBody from "@/components/niko-table/core/DataTableVirtualizedBody.vue"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"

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
const columnOrder = ref<string[]>([])
</script>

<template>
  <DataTableRoot
    v-model:column-order="columnOrder"
    :data="employees"
    :columns="columns"
  >
    <template #name-cell="{ row }"
      ><span class="font-medium">{{ row.original.name }}</span></template
    >
    <template #email-cell="{ row }"
      ><span class="text-muted-foreground">{{
        row.original.email
      }}</span></template
    >
    <template #status-cell="{ row }"
      ><Badge :variant="STATUS[row.original.status]">{{
        row.original.status
      }}</Badge></template
    >
    <template #salary-cell="{ row }"
      ><span class="font-mono"
        >${{ row.original.salary.toLocaleString("en-US") }}</span
      ></template
    >

    <DataTableColumnResize />
    <!-- Drag a header, or a column in the view menu: both change the same order. -->
    <DataTableToolbarSection class="justify-between">
      <DataTableSearchFilter placeholder="Search employees..." />
      <DataTableViewDndMenu @reset="columnOrder = []" />
    </DataTableToolbarSection>
    <DataTableColumnDndProvider>
      <!-- It needs a height: without one every row is in view. -->
      <DataTable :height="500">
        <DataTableHeader />
        <DataTableVirtualizedBody :estimate-size="39">
          <DataTableEmptyBody>
            <DataTableEmptyFilteredMessage>
              <DataTableEmptyIcon><Inbox class="size-12" /></DataTableEmptyIcon>
              <DataTableEmptyTitle>No matches found</DataTableEmptyTitle>
              <DataTableEmptyDescription
                >Try a different search.</DataTableEmptyDescription
              >
            </DataTableEmptyFilteredMessage>
          </DataTableEmptyBody>
        </DataTableVirtualizedBody>
      </DataTable>
    </DataTableColumnDndProvider>
  </DataTableRoot>
</template>
