<script lang="ts">
  import Bug from "@lucide/svelte/icons/bug"
  import Ellipsis from "@lucide/svelte/icons/ellipsis"
  import ListChecks from "@lucide/svelte/icons/list-checks"
  import SearchX from "@lucide/svelte/icons/search-x"
  import Sparkles from "@lucide/svelte/icons/sparkles"
  import Wrench from "@lucide/svelte/icons/wrench"
  import DataTableClearFilter from "#lib/components/niko-table/components/data-table-clear-filter.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/data-table-empty-description.svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/data-table-empty-filtered-message.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/data-table-empty-icon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/data-table-empty-message.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/data-table-empty-title.svelte"
  import DataTableFacetedFilter from "#lib/components/niko-table/components/data-table-faceted-filter.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/data-table-row-context-menu-slot.svelte"
  import DataTableRowDndProvider from "#lib/components/niko-table/components/data-table-row-dnd-provider.svelte"
  import DataTableRowMenuScope from "#lib/components/niko-table/components/data-table-row-menu-scope.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/data-table-search-filter.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/data-table-toolbar-section.svelte"
  import DataTableViewDndMenu from "#lib/components/niko-table/components/data-table-view-dnd-menu.svelte"
  import RowMenuSeparator from "#lib/components/niko-table/components/row-menu-separator.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import { Avatar, AvatarFallback } from "#lib/components/ui/avatar/index.js"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import { columns } from "./backlog-columns.js"
  import { issues as sampleIssues, type Issue } from "./backlog-data.js"
  import {
    belowTheLine,
    initials,
    statusLabel,
    typeLabel,
  } from "./backlog-format.js"
  import BacklogHeader from "./backlog-header.svelte"
  import IssueDragHandle from "./issue-drag-handle.svelte"
  import IssueStatusSub from "./row-actions/issue-status-sub.svelte"
  import MoveToBottomItem from "./row-actions/move-to-bottom-item.svelte"
  import MoveToTopItem from "./row-actions/move-to-top-item.svelte"
  import RemoveIssueItem from "./row-actions/remove-issue-item.svelte"

  const typeIcon = { feature: Sparkles, bug: Bug, chore: Wrench }
  const typeStyle = {
    feature: "text-primary",
    bug: "text-destructive",
    chore: "text-muted-foreground",
  }
  const statusStyle = {
    todo: "text-muted-foreground",
    "in-progress": "border-primary text-primary",
    "in-review": "border-warning text-warning",
    done: "border-success text-success",
  }

  /** In priority order: this order is the backlog. */
  let issues = $state.raw(sampleIssues)
  /** Empty is the order in backlog-columns.ts. */
  let columnOrder = $state<string[]>([])
  let lastAction = $state("")

  /** The issues that do not fit in the sprint, and the first of them. */
  const line = $derived(belowTheLine(issues))
  const dim = (issue: Issue) =>
    line.keys.has(issue.key) ? "opacity-60" : undefined

  function sayMoved(key: string) {
    const position = issues.findIndex(issue => issue.key === key) + 1
    lastAction = `${key} moved to position ${position}`
  }

  function moveTo(issue: Issue, edge: "top" | "bottom") {
    const others = issues.filter(({ key }) => key !== issue.key)
    issues = edge === "top" ? [issue, ...others] : [...others, issue]
    sayMoved(issue.key)
  }

  function setStatus({ key }: Issue, status: Issue["status"]) {
    issues = issues.map(issue =>
      issue.key === key ? { ...issue, status } : issue,
    )
    lastAction = `${key} is now ${status.replace("-", " ")}`
  }

  function remove({ key }: Issue) {
    issues = issues.filter(issue => issue.key !== key)
    lastAction = `${key} removed from the sprint`
  }
</script>

<!-- The row's actions, put together once, for the "…" button and right-click. -->
{#snippet rowMenu()}
  <MoveToTopItem onSelect={issue => moveTo(issue, "top")} />
  <MoveToBottomItem onSelect={issue => moveTo(issue, "bottom")} />
  <IssueStatusSub onSelect={setStatus} />
  <RowMenuSeparator />
  <RemoveIssueItem onSelect={remove} />
{/snippet}

<div
  class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
>
  <DataTableRoot
    bind:columnOrder
    data={issues}
    {columns}
    getRowId={issue => issue.key}
  >
    {#snippet header()}
      <DataTableColumnHeader><DataTableColumnTitle /></DataTableColumnHeader>
    {/snippet}
    {#snippet rankHeader()}
      <DataTableColumnHeader>
        <DataTableColumnTitle title="#" />
      </DataTableColumnHeader>
    {/snippet}
    {#snippet estimateHeader()}
      <DataTableColumnHeader>
        <DataTableColumnTitle title="Pts" />
      </DataTableColumnHeader>
    {/snippet}
    {#snippet dragHeader()}
      <span class="sr-only">Reorder</span>
    {/snippet}
    {#snippet dragCell({ row })}
      <IssueDragHandle issue={row.original} />
    {/snippet}
    {#snippet rankCell({ row })}
      <div class={["text-muted-foreground tabular-nums", dim(row.original)]}>
        {row.index + 1}
        {#if line.keys.has(row.id)}
          <span class="sr-only">, below the line</span>
        {/if}
      </div>
    {/snippet}
    {#snippet issueCell({ row })}
      <div class="flex min-w-0 flex-col gap-0.5">
        {#if line.first === row.id}
          <span
            class="text-xs font-medium tracking-wide text-warning uppercase"
          >
            Below the line
          </span>
        {/if}
        <div class={["flex min-w-0 flex-col", dim(row.original)]}>
          <span class="font-mono text-xs text-muted-foreground">
            {row.original.key}
          </span>
          <span class="truncate font-medium">{row.original.title}</span>
        </div>
      </div>
    {/snippet}
    {#snippet typeCell({ row })}
      {const Icon = $derived(typeIcon[row.original.type])}
      <div class={["flex items-center gap-2", dim(row.original)]}>
        <Icon
          class={["size-4", typeStyle[row.original.type]]}
          aria-hidden="true"
        />
        {typeLabel[row.original.type]}
      </div>
    {/snippet}
    {#snippet estimateCell({ row })}
      <div class={["text-right tabular-nums", dim(row.original)]}>
        {row.original.estimate}<span class="sr-only"> points</span>
      </div>
    {/snippet}
    {#snippet assigneeCell({ row })}
      <div class={dim(row.original)}>
        {#if row.original.assignee}
          <Avatar class="size-7" title={row.original.assignee}>
            <AvatarFallback class="text-xs">
              {initials(row.original.assignee)}
            </AvatarFallback>
            <span class="sr-only">{row.original.assignee}</span>
          </Avatar>
        {:else}
          <span class="text-sm text-muted-foreground italic">Unassigned</span>
        {/if}
      </div>
    {/snippet}
    {#snippet statusCell({ row })}
      <div class={dim(row.original)}>
        <Badge variant="outline" class={statusStyle[row.original.status]}>
          {statusLabel[row.original.status]}
        </Badge>
      </div>
    {/snippet}
    {#snippet labelsCell({ row })}
      <div class={["flex gap-1", dim(row.original)]}>
        {#each row.original.labels as label (label)}
          <Badge variant="secondary">{label}</Badge>
        {/each}
      </div>
    {/snippet}
    {#snippet actionsHeader()}
      <span class="sr-only">Actions</span>
    {/snippet}
    {#snippet actionsCell({ row })}
      <div class="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger>
            {#snippet child({ props })}
              <Button
                {...props}
                type="button"
                variant="ghost"
                size="icon"
                class="size-8"
                aria-label={`Open actions for ${row.original.key}`}
              >
                <Ellipsis />
              </Button>
            {/snippet}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DataTableRowMenuScope row={row.original} surface="dropdown">
              {@render rowMenu()}
            </DataTableRowMenuScope>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    {/snippet}

    <div class="flex flex-col gap-4">
      <BacklogHeader {issues} below={line.keys} />
      <DataTableToolbarSection class="flex-wrap px-0">
        <DataTableSearchFilter
          placeholder="Search issues..."
          class="min-w-48 flex-none sm:w-64"
        />
        <DataTableFacetedFilter accessorKey="type" multiple />
        <DataTableFacetedFilter accessorKey="status" multiple />
        <DataTableClearFilter />
        <div class="ml-auto">
          <DataTableViewDndMenu onReset={() => (columnOrder = [])} />
        </div>
      </DataTableToolbarSection>
      <DataTableRowDndProvider
        bind:data={issues}
        onReorder={(_, { activeId }) => sayMoved(activeId)}
      >
        <DataTable>
          <DataTableHeader />
          <DataTableBody>
            <DataTableRowContextMenuSlot>
              {@render rowMenu()}
            </DataTableRowContextMenuSlot>
            <DataTableEmptyBody>
              <DataTableEmptyMessage>
                <DataTableEmptyIcon>
                  <ListChecks class="size-12" />
                </DataTableEmptyIcon>
                <DataTableEmptyTitle>The sprint is empty</DataTableEmptyTitle>
                <DataTableEmptyDescription>
                  Every issue was removed from the sprint.
                </DataTableEmptyDescription>
              </DataTableEmptyMessage>
              <DataTableEmptyFilteredMessage>
                <DataTableEmptyIcon>
                  <SearchX class="size-12" />
                </DataTableEmptyIcon>
                <DataTableEmptyTitle>No matching issues</DataTableEmptyTitle>
                <DataTableEmptyDescription>
                  Try another search, or clear the filters.
                </DataTableEmptyDescription>
              </DataTableEmptyFilteredMessage>
            </DataTableEmptyBody>
          </DataTableBody>
        </DataTable>
      </DataTableRowDndProvider>
      <p class="text-xs text-muted-foreground" aria-live="polite">
        {lastAction ||
          "Drag the handle, or focus it and press Space, to reorder."}
      </p>
    </div>
  </DataTableRoot>
</div>
