<script lang="ts">
  import Ellipsis from "@lucide/svelte/icons/ellipsis"
  import ScrollText from "@lucide/svelte/icons/scroll-text"
  import SearchX from "@lucide/svelte/icons/search-x"
  import DataTableClearFilter from "#lib/components/niko-table/components/data-table-clear-filter.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/data-table-column-sort-menu.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/data-table-empty-description.svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/data-table-empty-filtered-message.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/data-table-empty-icon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/data-table-empty-message.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/data-table-empty-title.svelte"
  import DataTableFacetedFilter from "#lib/components/niko-table/components/data-table-faceted-filter.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/data-table-row-context-menu-slot.svelte"
  import DataTableRowMenuScope from "#lib/components/niko-table/components/data-table-row-menu-scope.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/data-table-search-filter.svelte"
  import DataTableSliderFilter from "#lib/components/niko-table/components/data-table-slider-filter.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/data-table-toolbar-section.svelte"
  import DataTableViewMenu from "#lib/components/niko-table/components/data-table-view-menu.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/data-table-virtualized-body.svelte"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import { columns } from "./logs-columns.js"
  import { requestLogs, type RequestLog } from "./logs-data.js"
  import { formatTime, methodStyle, statusStyle } from "./logs-format.js"
  import LogSheet from "./log-sheet.svelte"
  import LogsSummary from "./logs-summary.svelte"
  import CopyRequestIdItem from "./row-actions/copy-request-id-item.svelte"
  import FilterByPathItem from "./row-actions/filter-by-path-item.svelte"
  import ViewLogItem from "./row-actions/view-log-item.svelte"

  /** Every row is this tall, in pixels. Change it with the padding or the text. */
  const ROW_HEIGHT = 41
  /** From here on the bar in the latency column is full. */
  const BAR_MAX_MS = 1000

  let viewing = $state.raw<RequestLog>()
  let isSheetOpen = $state(false)
  let lastAction = $state("")

  function view(log: RequestLog) {
    viewing = log
    isSheetOpen = true
  }

  function copyId({ id }: RequestLog) {
    // A browser may refuse; the note below the table still shows it.
    void navigator.clipboard?.writeText(id).catch(() => {})
    lastAction = `Copied ${id}`
  }
</script>

<!-- The row's actions, put together once, for the "…" button and right-click. -->
{#snippet rowMenu()}
  <ViewLogItem onSelect={view} />
  <CopyRequestIdItem onSelect={copyId} />
  <FilterByPathItem
    onSelect={log => (lastAction = `Filtered to ${log.path}`)}
  />
{/snippet}

<div
  class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
>
  <DataTableRoot
    data={requestLogs}
    {columns}
    initialState={{ columnVisibility: { id: false, statusClass: false } }}
  >
    {#snippet header()}
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
      </DataTableColumnHeader>
    {/snippet}
    {#snippet timestampCell({ row })}
      <span
        class="font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums"
      >
        {formatTime(row.original.timestamp)}
      </span>
    {/snippet}
    {#snippet methodCell({ row })}
      <Badge
        variant="outline"
        class={[
          "border-0 font-mono text-[11px]",
          methodStyle[row.original.method],
        ]}
      >
        {row.original.method}
      </Badge>
    {/snippet}
    {#snippet pathCell({ row })}
      <span class="block max-w-xs truncate font-mono text-xs">
        {row.original.path}
      </span>
    {/snippet}
    {#snippet statusCell({ row })}
      <span
        class={[
          "font-mono text-xs font-medium tabular-nums",
          statusStyle(row.original.status),
        ]}
      >
        {row.original.status}
      </span>
    {/snippet}
    {#snippet latencyMsCell({ row })}
      <span class="flex items-center gap-2">
        <span class="w-14 text-right font-mono text-xs tabular-nums">
          {row.original.latencyMs} ms
        </span>
        <span
          class="h-1.5 w-16 overflow-hidden rounded-full bg-muted"
          aria-hidden="true"
        >
          <span
            class={[
              "block h-full rounded-full",
              row.original.latencyMs > 500 ? "bg-warning" : "bg-primary",
            ]}
            style:width={`${Math.min(100, (row.original.latencyMs / BAR_MAX_MS) * 100)}%`}
          ></span>
        </span>
      </span>
    {/snippet}
    {#snippet regionCell({ row })}
      <span class="font-mono text-xs text-muted-foreground">
        {row.original.region}
      </span>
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
                class="size-6"
                aria-label={`Open actions for request ${row.original.id}`}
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
      <div class="flex flex-col gap-0.5">
        <h2 class="text-base font-semibold">Request logs</h2>
        <p class="text-sm text-muted-foreground">
          The last 24 hours, newest first. Click a request for details.
        </p>
      </div>
      <LogsSummary />
      <DataTableToolbarSection class="flex-wrap px-0">
        <DataTableSearchFilter
          placeholder="Search path or request ID..."
          class="min-w-48 flex-none sm:w-64"
        />
        <DataTableFacetedFilter accessorKey="method" multiple />
        <DataTableFacetedFilter accessorKey="statusClass" multiple />
        <DataTableFacetedFilter accessorKey="region" multiple />
        <DataTableSliderFilter accessorKey="latencyMs" />
        <DataTableClearFilter />
        <div class="ml-auto"><DataTableViewMenu /></div>
      </DataTableToolbarSection>
      <!-- 5,000 rows, and only those in view are on the page. -->
      <DataTable height={520} class="rounded-lg border">
        <DataTableHeader />
        <DataTableVirtualizedBody
          estimateSize={ROW_HEIGHT}
          fixedRowHeight
          onRowClick={view}
        >
          <DataTableRowContextMenuSlot>
            {@render rowMenu()}
          </DataTableRowContextMenuSlot>
          <DataTableEmptyBody>
            <DataTableEmptyMessage>
              <DataTableEmptyIcon>
                <ScrollText class="size-12" />
              </DataTableEmptyIcon>
              <DataTableEmptyTitle>No requests yet</DataTableEmptyTitle>
              <DataTableEmptyDescription>
                Requests to your API show up here.
              </DataTableEmptyDescription>
            </DataTableEmptyMessage>
            <DataTableEmptyFilteredMessage>
              <DataTableEmptyIcon>
                <SearchX class="size-12" />
              </DataTableEmptyIcon>
              <DataTableEmptyTitle>No matching requests</DataTableEmptyTitle>
              <DataTableEmptyDescription>
                Try a different search or clear the filters.
              </DataTableEmptyDescription>
            </DataTableEmptyFilteredMessage>
          </DataTableEmptyBody>
        </DataTableVirtualizedBody>
      </DataTable>
      <p class="text-xs text-muted-foreground empty:sr-only" aria-live="polite">
        {lastAction}
      </p>
    </div>
  </DataTableRoot>
  <LogSheet bind:open={isSheetOpen} log={viewing} />
</div>
