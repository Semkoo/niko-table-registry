<script lang="ts">
  import Ellipsis from "@lucide/svelte/icons/ellipsis"
  import Landmark from "@lucide/svelte/icons/landmark"
  import SearchX from "@lucide/svelte/icons/search-x"
  import type { ColumnFiltersState } from "@tanstack/svelte-table"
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
  import DataTableRowMenuScope from "#lib/components/niko-table/components/data-table-row-menu-scope.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/data-table-search-filter.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/data-table-toolbar-section.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/data-table-virtualized-body.svelte"
  import type { GlobalFilter } from "#lib/components/niko-table/types.js"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import CopyTransactionIdItem from "./row-actions/copy-transaction-id-item.svelte"
  import ShowOnlyCategoryItem from "./row-actions/show-only-category-item.svelte"
  import ViewTransactionItem from "./row-actions/view-transaction-item.svelte"
  import TransactionSheet from "./transaction-sheet.svelte"
  import TransactionsSummary from "./transactions-summary.svelte"
  import { columns } from "./transactions-columns.js"
  import {
    categoryOptions,
    typeOptions,
    type Transaction,
  } from "./transactions-data.js"
  import { categoryFilter, pickedValues } from "./transactions-filters.js"
  import {
    amountStyle,
    formatClock,
    formatDay,
    formatMoney,
    formatSigned,
    sameDay,
  } from "./transactions-format.js"
  import { useTransactions } from "./use-transactions.svelte.js"

  /** Every row is this tall, in pixels. Change it with the padding or the text. */
  const ROW_HEIGHT = 53

  let search = $state<GlobalFilter>("")
  let columnFilters = $state.raw<ColumnFiltersState>([])
  const list = useTransactions(() => ({
    search: typeof search === "string" ? search : "",
    category: pickedValues(columnFilters, "category"),
    type: pickedValues(columnFilters, "type"),
  }))
  const isAtEnd = $derived(list.page.nextCursor === null)
  const progress = $derived.by(() => {
    if (list.loading === "more") return "Loading more…"
    if (list.loading === "filters") return "Updating…"
    if (list.hasFailed) return "Could not load transactions"
    return isAtEnd ? "End of list" : ""
  })

  // Another list starts at the top. Before it is drawn: at the old place, the
  // table would be near the end of it, and ask for more.
  let tableBox = $state<HTMLElement>()
  const firstId = $derived(list.rows[0]?.id)
  $effect.pre(() => {
    void firstId
    tableBox?.querySelector("[data-slot=table-container]")?.scrollTo(0, 0)
  })

  let viewing = $state.raw<Transaction>()
  let isSheetOpen = $state(false)
  let lastAction = $state("")
  let copied = $state(false)
  let copiedTimer: ReturnType<typeof setTimeout>

  function view(transaction: Transaction) {
    viewing = transaction
    isSheetOpen = true
  }

  function copyId({ id }: Transaction) {
    // A browser may refuse; the note below the table still shows it.
    void navigator.clipboard?.writeText(id).catch(() => {})
    copied = true
    clearTimeout(copiedTimer)
    copiedTimer = setTimeout(() => (copied = false), 1500)
    lastAction = `Copied ${id}`
  }

  function showOnlyCategory({ category }: Transaction) {
    columnFilters = [
      ...columnFilters.filter(({ id }) => id !== "category"),
      categoryFilter(category),
    ]
    lastAction = `Showing only ${category}`
  }

  /** The day is bold once, on the first of its rows. */
  function isFirstOfDay(index: number) {
    const [previous, current] = [list.rows[index - 1], list.rows[index]]
    return !previous || !current || !sameDay(previous, current)
  }
</script>

<!-- The row's actions, put together once, for the "…" button and right-click. -->
{#snippet rowMenu()}
  <ViewTransactionItem onSelect={view} />
  <CopyTransactionIdItem onSelect={copyId} />
  <ShowOnlyCategoryItem onSelect={showOnlyCategory} />
{/snippet}

<div
  class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
>
  <!-- The server searches and filters; the table only shows its answer. -->
  <DataTableRoot
    bind:globalFilter={search}
    bind:columnFilters
    data={list.rows}
    {columns}
    config={{ manualFiltering: true }}
    initialState={{ columnVisibility: { type: false } }}
  >
    {#snippet header({ column })}
      <DataTableColumnHeader
        class={[column.columnDef.meta?.variant === "number" && "justify-end"]}
      >
        <DataTableColumnTitle />
      </DataTableColumnHeader>
    {/snippet}
    {#snippet dateCell({ row })}
      <span class="flex flex-col leading-tight whitespace-nowrap">
        <span
          class={[
            "text-sm",
            isFirstOfDay(row.index) ? "font-medium" : "text-muted-foreground",
          ]}
        >
          {formatDay(row.original.date)}
        </span>
        <span class="text-xs text-muted-foreground tabular-nums">
          {formatClock(row.original.date)} UTC
        </span>
      </span>
    {/snippet}
    {#snippet descriptionCell({ row })}
      <span class="flex max-w-72 flex-col">
        <span class="truncate text-sm">{row.original.description}</span>
        <span class="truncate text-xs text-muted-foreground">
          {row.original.account}
        </span>
      </span>
    {/snippet}
    {#snippet categoryCell({ row })}
      <Badge variant="secondary">{row.original.category}</Badge>
    {/snippet}
    {#snippet amountCell({ row })}
      <span
        class={[
          "block text-right text-sm font-medium whitespace-nowrap tabular-nums",
          amountStyle(row.original),
        ]}
      >
        {formatSigned(row.original.amount)}
      </span>
    {/snippet}
    {#snippet balanceCell({ row })}
      <span
        class="block text-right text-sm whitespace-nowrap text-muted-foreground tabular-nums"
      >
        {formatMoney(row.original.balance)}
      </span>
    {/snippet}
    {#snippet statusCell({ row })}
      {#if row.original.status === "pending"}
        <Badge variant="outline" class="border-warning/40 text-warning">
          Pending
        </Badge>
      {:else}
        <span class="text-xs text-muted-foreground">Posted</span>
      {/if}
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
                aria-label={`Open actions for transaction ${row.original.id}`}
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
        <h2 class="text-base font-semibold">Transactions</h2>
        <p class="text-sm text-muted-foreground">
          Loaded {list.rows.length.toLocaleString("en-US")} of
          {list.page.total.toLocaleString("en-US")}. More load as you scroll.
        </p>
      </div>
      <TransactionsSummary page={list.page} />
      <DataTableToolbarSection class="flex-wrap px-0">
        <DataTableSearchFilter
          placeholder="Search description, ID or account..."
          class="min-w-48 flex-none sm:w-72"
        />
        <!-- Every option and no counts: the table knows only the rows it has loaded. -->
        <DataTableFacetedFilter
          accessorKey="category"
          options={categoryOptions}
          multiple
          showCounts={false}
        />
        <DataTableFacetedFilter
          accessorKey="type"
          options={typeOptions}
          multiple
          showCounts={false}
        />
        <DataTableClearFilter />
      </DataTableToolbarSection>
      <!-- 20,000 on the server, 100 at a time, and only those in view on the page. -->
      <div bind:this={tableBox}>
        <DataTable
          height={560}
          class={`rounded-lg border ${list.loading === "filters" ? "opacity-60" : ""}`}
        >
          <DataTableHeader />
          <DataTableVirtualizedBody
            estimateSize={ROW_HEIGHT}
            fixedRowHeight
            prefetchThreshold={15}
            onNearEnd={list.loadMore}
            onRowClick={view}
          >
            <DataTableRowContextMenuSlot>
              {@render rowMenu()}
            </DataTableRowContextMenuSlot>
            <DataTableEmptyBody>
              <DataTableEmptyMessage>
                <DataTableEmptyIcon>
                  <Landmark class="size-12" />
                </DataTableEmptyIcon>
                <DataTableEmptyTitle>No transactions yet</DataTableEmptyTitle>
                <DataTableEmptyDescription>
                  Money in and out shows up here.
                </DataTableEmptyDescription>
              </DataTableEmptyMessage>
              <DataTableEmptyFilteredMessage>
                <DataTableEmptyIcon>
                  <SearchX class="size-12" />
                </DataTableEmptyIcon>
                <DataTableEmptyTitle>
                  No matching transactions
                </DataTableEmptyTitle>
                <DataTableEmptyDescription>
                  Try a different search or clear the filters.
                </DataTableEmptyDescription>
              </DataTableEmptyFilteredMessage>
            </DataTableEmptyBody>
          </DataTableVirtualizedBody>
        </DataTable>
      </div>
      <div
        class="flex items-center justify-between gap-2 text-xs text-muted-foreground"
      >
        <p aria-live="polite">{progress}</p>
        {#if (!isAtEnd || list.hasFailed) && !list.loading}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onclick={list.loadMore}
          >
            {list.hasFailed ? "Try again" : "Load more"}
          </Button>
        {/if}
      </div>
      <p class="text-xs text-muted-foreground empty:sr-only" aria-live="polite">
        {lastAction}
      </p>
    </div>
  </DataTableRoot>
  <TransactionSheet
    bind:open={isSheetOpen}
    transaction={viewing}
    isCopied={copied}
    onCopyId={copyId}
  />
</div>
