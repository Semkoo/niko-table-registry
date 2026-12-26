<script setup lang="ts">
import { computed, ref, watch } from "vue"
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  SearchX,
  Trash2,
  UserSearch,
} from "@lucide/vue"
import type { ExpandedState, RowSelectionState } from "@tanstack/vue-table"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnSortMenu from "@/components/niko-table/components/DataTableColumnSortMenu.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableEmptyDescription from "@/components/niko-table/components/DataTableEmptyDescription.vue"
import DataTableEmptyFilteredMessage from "@/components/niko-table/components/DataTableEmptyFilteredMessage.vue"
import DataTableEmptyIcon from "@/components/niko-table/components/DataTableEmptyIcon.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTableEmptyTitle from "@/components/niko-table/components/DataTableEmptyTitle.vue"
import DataTablePagination from "@/components/niko-table/components/DataTablePagination.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableSelectionBar from "@/components/niko-table/components/DataTableSelectionBar.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTableViewMenu from "@/components/niko-table/components/DataTableViewMenu.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import type {
  DataTableColumns,
  DataTableFilterFn,
  GlobalFilter,
} from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import TableStateCard from "./shared/TableStateCard.vue"

type Project = {
  id: string
  name: string
  status: "active" | "completed" | "on-hold"
  budget: number
  subRows?: Project[]
}

const data = ref<Project[]>([
  {
    id: "1",
    name: "Website Redesign",
    status: "active",
    budget: 50000,
    subRows: [
      {
        id: "1-1",
        name: "UI/UX Design",
        status: "completed",
        budget: 15000,
        subRows: [
          {
            id: "1-1-1",
            name: "Wireframes",
            status: "completed",
            budget: 5000,
          },
          {
            id: "1-1-2",
            name: "Mockups",
            status: "completed",
            budget: 10000,
          },
        ],
      },
      {
        id: "1-2",
        name: "Frontend Development",
        status: "active",
        budget: 25000,
      },
      {
        id: "1-3",
        name: "Backend Integration",
        status: "on-hold",
        budget: 10000,
      },
    ],
  },
  {
    id: "2",
    name: "Mobile App",
    status: "active",
    budget: 80000,
    subRows: [
      {
        id: "2-1",
        name: "iOS Development",
        status: "active",
        budget: 40000,
      },
      {
        id: "2-2",
        name: "Android Development",
        status: "active",
        budget: 40000,
      },
    ],
  },
  {
    id: "3",
    name: "Database Migration",
    status: "completed",
    budget: 30000,
  },
  {
    id: "4",
    name: "API Development",
    status: "active",
    budget: 45000,
    subRows: [
      {
        id: "4-1",
        name: "REST API",
        status: "completed",
        budget: 20000,
      },
      {
        id: "4-2",
        name: "GraphQL API",
        status: "active",
        budget: 25000,
      },
    ],
  },
])

const rowSelection = ref<RowSelectionState>({})
const expanded = ref<ExpandedState>({})
const search = ref<GlobalFilter>("")

// ---- Selection: picking a project picks all that is under it ----

const childrenOf = (project: Project) => project.subRows ?? []
const allOf = (project: Project): Project[] => [
  project,
  ...childrenOf(project).flatMap(allOf),
]
const allProjects = computed(() => data.value.flatMap(allOf))
const selected = computed(() =>
  allProjects.value.filter(({ id }) => rowSelection.value[id]),
)

function checkedState(projects: Project[]): boolean | "indeterminate" {
  const count = projects.filter(({ id }) => rowSelection.value[id]).length
  if (count === projects.length) return true
  return count > 0 && "indeterminate"
}

function select(projects: Project[], isSelected: boolean) {
  const ids = new Set(Object.keys(rowSelection.value))
  for (const { id } of projects) {
    if (isSelected) ids.add(id)
    else ids.delete(id)
  }
  // A project is selected when everything directly under it is. Children come
  // after their parent, so go backwards.
  for (const project of [...allProjects.value].reverse()) {
    const children = childrenOf(project)
    if (!children.length) continue
    if (children.every(({ id }) => ids.has(id))) ids.add(project.id)
    else ids.delete(project.id)
  }
  rowSelection.value = Object.fromEntries([...ids].map(id => [id, true]))
}

function deleteSelected() {
  const remaining = (projects: Project[]): Project[] =>
    projects
      .filter(({ id }) => !rowSelection.value[id])
      .map(project => ({
        ...project,
        subRows: project.subRows && remaining(project.subRows),
      }))
  data.value = remaining(data.value)
  rowSelection.value = {}
}

// ---- Search: a project stays while something under it matches ----

const matches = ({ name, status, budget }: Project, text: string) =>
  [name, status, String(budget)].some(value =>
    value.toLowerCase().includes(text),
  )
const searchTree: DataTableFilterFn<Project> = (row, _columnId, value) =>
  allOf(row.original).some(project =>
    matches(project, String(value).toLowerCase()),
  )

watch(search, value => {
  const text = typeof value === "string" ? value.trim().toLowerCase() : ""
  if (!text) return
  // Open what holds a match, so it can be seen.
  expanded.value = Object.fromEntries(
    allProjects.value
      .filter(
        project =>
          project.subRows && allOf(project).some(item => matches(item, text)),
      )
      .map(({ id }) => [id, true]),
  )
})

// ---- Columns ----

const STATUS_VARIANT = {
  active: "default",
  completed: "secondary",
  "on-hold": "outline",
} as const

const columns: DataTableColumns<Project> = [
  { accessorKey: "name", meta: { label: "Project Name", variant: "text" } },
  { accessorKey: "status", meta: { variant: "text" } },
  { accessorKey: "budget", meta: { variant: "number" } },
]
</script>

<template>
  <!-- get-sub-rows turns the list into a tree. -->
  <DataTableRoot
    v-model:row-selection="rowSelection"
    v-model:expanded="expanded"
    v-model:global-filter="search"
    :data="data"
    :columns="columns"
    :get-sub-rows="project => project.subRows"
    :global-filter-fn="searchTree"
    :config="{ enableExpanding: true, enableRowSelection: true }"
  >
    <template #header>
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
      </DataTableColumnHeader>
    </template>
    <template #name-header>
      <div class="flex items-center gap-2">
        <Checkbox
          :model-value="checkedState(allProjects)"
          aria-label="Select all"
          @update:model-value="select(allProjects, $event === true)"
        />
        <DataTableColumnHeader>
          <DataTableColumnTitle />
          <DataTableColumnSortMenu />
        </DataTableColumnHeader>
      </div>
    </template>
    <template #name-cell="{ row }">
      <div class="flex items-center gap-2">
        <!-- One step for each level, with a line to the row it is in. -->
        <div v-if="row.depth" class="flex" aria-hidden="true">
          <span
            v-for="level in row.depth"
            :key="level"
            class="relative h-5 w-6"
          >
            <template v-if="level === row.depth">
              <span
                :class="[
                  'absolute top-0 left-2.5 w-px bg-border',
                  row.getIsExpanded() ? 'h-5' : 'h-2.5',
                ]"
              />
              <span class="absolute top-2.5 left-2.5 h-px w-3 bg-border" />
            </template>
            <span
              v-else
              class="absolute top-0 left-2.5 h-full w-px bg-border"
            />
          </span>
        </div>
        <Button
          v-if="row.getCanExpand()"
          variant="ghost"
          size="icon-xs"
          :aria-expanded="row.getIsExpanded()"
          :aria-label="`Open ${row.original.name}`"
          @click="row.toggleExpanded()"
        >
          <ChevronDown v-if="row.getIsExpanded()" />
          <ChevronRight v-else />
        </Button>
        <span v-else class="w-6" />
        <Checkbox
          :model-value="checkedState(allOf(row.original))"
          :aria-label="`Select ${row.original.name}`"
          @update:model-value="select(allOf(row.original), $event === true)"
        />
        <span class="font-medium">{{ row.original.name }}</span>
      </div>
    </template>
    <template #status-cell="{ row }">
      <Badge :variant="STATUS_VARIANT[row.original.status]">{{
        row.original.status
      }}</Badge>
    </template>
    <template #budget-cell="{ row }">
      <span class="font-mono"
        >${{ row.original.budget.toLocaleString("en-US") }}</span
      >
    </template>

    <DataTableToolbarSection class="justify-between">
      <DataTableSearchFilter placeholder="Search projects..." />
      <div class="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" @click="expanded = true">
          <ChevronsUpDown class="mr-2 h-4 w-4" />
          Expand All
        </Button>
        <Button size="sm" variant="outline" @click="expanded = {}">
          <ChevronsDownUp class="mr-2 h-4 w-4" />
          Collapse All
        </Button>
        <DataTableViewMenu />
      </div>
    </DataTableToolbarSection>
    <DataTableSelectionBar
      :selected-count="selected.length"
      @clear="rowSelection = {}"
    >
      <Button size="sm" variant="destructive" @click="deleteSelected">
        <Trash2 class="mr-2 h-4 w-4" />
        Delete Selected
      </Button>
    </DataTableSelectionBar>
    <DataTable>
      <DataTableHeader />
      <DataTableBody>
        <DataTableEmptyBody>
          <DataTableEmptyMessage>
            <DataTableEmptyIcon
              ><UserSearch class="size-12"
            /></DataTableEmptyIcon>
            <DataTableEmptyTitle>No projects found</DataTableEmptyTitle>
            <DataTableEmptyDescription
              >There are no projects to display at this
              time.</DataTableEmptyDescription
            >
          </DataTableEmptyMessage>
          <DataTableEmptyFilteredMessage>
            <DataTableEmptyIcon><SearchX class="size-12" /></DataTableEmptyIcon>
            <DataTableEmptyTitle>No matches found</DataTableEmptyTitle>
            <DataTableEmptyDescription
              >Try adjusting your search to find what you're looking
              for.</DataTableEmptyDescription
            >
          </DataTableEmptyFilteredMessage>
        </DataTableEmptyBody>
      </DataTableBody>
    </DataTable>
    <DataTablePagination />
    <TableStateCard />
  </DataTableRoot>
</template>
