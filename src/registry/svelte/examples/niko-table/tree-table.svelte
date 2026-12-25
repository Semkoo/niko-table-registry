<script lang="ts">
  import type { ExpandedState, RowSelectionState } from "@tanstack/svelte-table"
  import ChevronDown from "@lucide/svelte/icons/chevron-down"
  import ChevronRight from "@lucide/svelte/icons/chevron-right"
  import ChevronsDownUp from "@lucide/svelte/icons/chevrons-down-up"
  import ChevronsUpDown from "@lucide/svelte/icons/chevrons-up-down"
  import Trash2 from "@lucide/svelte/icons/trash-2"
  import UserSearch from "@lucide/svelte/icons/user-search"
  import DataTableColumnHeader from "#lib/components/niko-table/components/DataTableColumnHeader.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/DataTableColumnSortMenu.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/DataTableColumnTitle.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/DataTableEmptyDescription.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/DataTableEmptyIcon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/DataTableEmptyMessage.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/DataTableEmptyTitle.svelte"
  import DataTablePagination from "#lib/components/niko-table/components/DataTablePagination.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/DataTableToolbarSection.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/DataTableEmptyBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import { Checkbox } from "#lib/components/ui/checkbox/index.js"

  type Project = {
    id: string
    name: string
    status: "active" | "completed" | "on-hold"
    budget: number
    subRows?: Project[]
  }

  let data = $state.raw<Project[]>([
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

  let rowSelection = $state.raw<RowSelectionState>({})
  let expanded = $state.raw<ExpandedState>({})

  // ---- Selection: picking a project picks all that is under it ----

  const childrenOf = (project: Project) => project.subRows ?? []
  const allOf = (project: Project): Project[] => [
    project,
    ...childrenOf(project).flatMap(allOf),
  ]
  const allProjects = $derived(data.flatMap(allOf))
  const selected = $derived(allProjects.filter(({ id }) => rowSelection[id]))

  const isPicked = ({ id }: Project) => !!rowSelection[id]
  const isHalfPicked = (projects: Project[]) =>
    projects.some(isPicked) && !projects.every(isPicked)

  function select(projects: Project[], isSelected: boolean) {
    const ids = new Set(Object.keys(rowSelection))
    for (const { id } of projects) {
      if (isSelected) ids.add(id)
      else ids.delete(id)
    }
    // A project is selected when everything directly under it is. Children come
    // after their parent, so go backwards.
    for (const project of [...allProjects].reverse()) {
      const children = childrenOf(project)
      if (!children.length) continue
      if (children.every(({ id }) => ids.has(id))) ids.add(project.id)
      else ids.delete(project.id)
    }
    rowSelection = Object.fromEntries([...ids].map(id => [id, true]))
  }

  function deleteSelected() {
    const remaining = (projects: Project[]): Project[] =>
      projects
        .filter(({ id }) => !rowSelection[id])
        .map(project => ({
          ...project,
          subRows: project.subRows && remaining(project.subRows),
        }))
    data = remaining(data)
    rowSelection = {}
  }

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

<!-- getSubRows turns the list into a tree. -->
<DataTableRoot
  bind:rowSelection
  bind:expanded
  {data}
  {columns}
  getSubRows={project => project.subRows}
  config={{ enableExpanding: true, enableRowSelection: true }}
>
  {#snippet header()}
    <DataTableColumnHeader>
      <DataTableColumnTitle /><DataTableColumnSortMenu />
    </DataTableColumnHeader>
  {/snippet}
  {#snippet nameHeader()}
    <div class="flex items-center gap-2">
      <Checkbox
        checked={allProjects.length > 0 && allProjects.every(isPicked)}
        indeterminate={isHalfPicked(allProjects)}
        aria-label="Select all"
        onCheckedChange={checked => select(allProjects, checked)}
      />
      <DataTableColumnHeader>
        <DataTableColumnTitle /><DataTableColumnSortMenu />
      </DataTableColumnHeader>
    </div>
  {/snippet}
  {#snippet nameCell({ row })}
    <div class="flex items-center gap-2">
      <!-- One step for each level, with a line to the row it is in. -->
      {#if row.depth}
        <div class="flex" aria-hidden="true">
          {#each { length: row.depth }, level}
            <span class="relative h-5 w-6">
              {#if level === row.depth - 1}
                <span
                  class={[
                    "absolute top-0 left-2.5 w-px bg-border",
                    row.getIsExpanded() ? "h-5" : "h-2.5",
                  ]}
                ></span>
                <span class="absolute top-2.5 left-2.5 h-px w-3 bg-border"
                ></span>
              {:else}
                <span class="absolute top-0 left-2.5 h-full w-px bg-border"
                ></span>
              {/if}
            </span>
          {/each}
        </div>
      {/if}
      {#if row.getCanExpand()}
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-expanded={row.getIsExpanded()}
          aria-label={`Open ${row.original.name}`}
          onclick={() => row.toggleExpanded()}
        >
          {#if row.getIsExpanded()}<ChevronDown />{:else}<ChevronRight />{/if}
        </Button>
      {:else}
        <span class="w-6"></span>
      {/if}
      <Checkbox
        checked={isPicked(row.original)}
        indeterminate={isHalfPicked(allOf(row.original))}
        aria-label={`Select ${row.original.name}`}
        onCheckedChange={checked => select(allOf(row.original), checked)}
      />
      <span class="font-medium">{row.original.name}</span>
    </div>
  {/snippet}
  {#snippet statusCell({ row })}
    <Badge variant={STATUS_VARIANT[row.original.status]}>
      {row.original.status}
    </Badge>
  {/snippet}
  {#snippet budgetCell({ row })}
    <span class="font-mono">
      ${row.original.budget.toLocaleString("en-US")}
    </span>
  {/snippet}

  <DataTableToolbarSection>
    <Button
      type="button"
      size="sm"
      variant="outline"
      onclick={() => (expanded = true)}
    >
      <ChevronsUpDown class="mr-2 h-4 w-4" />
      Expand All
    </Button>
    <Button
      type="button"
      size="sm"
      variant="outline"
      onclick={() => (expanded = {})}
    >
      <ChevronsDownUp class="mr-2 h-4 w-4" />
      Collapse All
    </Button>
    {#if selected.length}
      <Button
        type="button"
        size="sm"
        variant="destructive"
        onclick={deleteSelected}
      >
        <Trash2 class="mr-2 h-4 w-4" />
        Delete Selected
      </Button>
    {/if}
  </DataTableToolbarSection>
  <DataTable>
    <DataTableHeader />
    <DataTableBody>
      <DataTableEmptyBody>
        <DataTableEmptyMessage>
          <DataTableEmptyIcon>
            <UserSearch class="size-12" />
          </DataTableEmptyIcon>
          <DataTableEmptyTitle>No projects found</DataTableEmptyTitle>
          <DataTableEmptyDescription>
            There are no projects to display at this time.
          </DataTableEmptyDescription>
        </DataTableEmptyMessage>
      </DataTableEmptyBody>
    </DataTableBody>
  </DataTable>
  <DataTablePagination />
</DataTableRoot>
