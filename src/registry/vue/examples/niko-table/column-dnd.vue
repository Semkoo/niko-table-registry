<script setup lang="ts">
import { computed, ref } from "vue"
import { ChevronRight, Inbox } from "@lucide/vue"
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
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import type {
  DataTableColumns,
  DataTableInitialState,
} from "@/components/niko-table/types"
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

// An empty order is the one of `columns`.
const START = {
  columnOrder: [],
  columnVisibility: {},
  globalFilter: "",
} satisfies DataTableInitialState
const state = ref<DataTableInitialState>({ ...START })

const summary = computed(() => {
  const { columnOrder, columnVisibility, globalFilter } = state.value
  return {
    "Total columns": columns.length,
    "Current order": columnOrder?.join(" → ") || "As in the code",
    Hidden:
      Object.entries(columnVisibility ?? {})
        .flatMap(([id, isOn]) => (isOn ? [] : [id]))
        .join(", ") || "None",
    Search: globalFilter || "None",
  }
})
</script>

<template>
  <div class="w-full space-y-4">
    <DataTableRoot
      v-model:column-order="state.columnOrder"
      v-model:column-visibility="state.columnVisibility"
      v-model:global-filter="state.globalFilter"
      :data="employees"
      :columns="columns"
    >
      <template #name-cell="{ row }"
        ><span class="font-medium">{{ row.original.name }}</span></template
      >
      <template #status-cell="{ row }"
        ><Badge :variant="STATUS[row.original.status]">{{
          row.original.status
        }}</Badge></template
      >

      <DataTableColumnResize />
      <!-- Drag a header, or a column in the view menu: both change the same order. -->
      <DataTableToolbarSection class="justify-between">
        <DataTableSearchFilter placeholder="Search employees..." />
        <DataTableViewDndMenu @reset="state = { ...START }" />
      </DataTableToolbarSection>
      <DataTableColumnDndProvider>
        <DataTable>
          <DataTableHeader />
          <DataTableBody>
            <DataTableEmptyBody>
              <DataTableEmptyFilteredMessage>
                <DataTableEmptyIcon
                  ><Inbox class="size-12"
                /></DataTableEmptyIcon>
                <DataTableEmptyTitle>No matches found</DataTableEmptyTitle>
                <DataTableEmptyDescription
                  >Try a different search.</DataTableEmptyDescription
                >
              </DataTableEmptyFilteredMessage>
            </DataTableEmptyBody>
          </DataTableBody>
        </DataTable>
      </DataTableColumnDndProvider>
    </DataTableRoot>

    <Card>
      <CardHeader>
        <CardTitle>Column DnD State</CardTitle>
        <CardDescription
          >Header drag, view-menu drag, visibility and search, all
          live.</CardDescription
        >
        <CardAction>
          <Button variant="outline" size="sm" @click="state = { ...START }"
            >Reset</Button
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
              state
            }}</pre>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  </div>
</template>
