<script lang="ts">
  import { untrack } from "svelte"
  import CircleAlert from "@lucide/svelte/icons/circle-alert"
  import Database from "@lucide/svelte/icons/database"
  import SearchX from "@lucide/svelte/icons/search-x"
  import DataTableColumnDateFilterMenu from "#lib/components/niko-table/components/data-table-column-date-filter-menu.svelte"
  import DataTableColumnFacetedFilterMenu from "#lib/components/niko-table/components/data-table-column-faceted-filter-menu.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnSliderFilterMenu from "#lib/components/niko-table/components/data-table-column-slider-filter-menu.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/data-table-column-sort-menu.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/data-table-empty-description.svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/data-table-empty-filtered-message.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/data-table-empty-icon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/data-table-empty-message.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/data-table-empty-title.svelte"
  import DataTableFacetedFilter from "#lib/components/niko-table/components/data-table-faceted-filter.svelte"
  import DataTableFilterMenu from "#lib/components/niko-table/components/data-table-filter-menu.svelte"
  import DataTablePagination from "#lib/components/niko-table/components/data-table-pagination.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/data-table-search-filter.svelte"
  import DataTableSortMenu from "#lib/components/niko-table/components/data-table-sort-menu.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/data-table-toolbar-section.svelte"
  import DataTableViewMenu from "#lib/components/niko-table/components/data-table-view-menu.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableSkeleton from "#lib/components/niko-table/core/data-table-skeleton.svelte"
  import {
    Alert,
    AlertAction,
    AlertDescription,
    AlertTitle,
  } from "#lib/components/ui/alert/index.js"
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
  import { fetchProducts } from "./shared/drizzle-server.js"
  import { categoryOptions, columnIds } from "./shared/products.js"
  import { serverColumns } from "./shared/server-columns.js"
  import UrlCard from "./shared/url-card.svelte"
  import { useLatest } from "./shared/use-latest.svelte.js"
  import { useUrlQuery } from "./shared/use-url-query.svelte.js"
  import { useUrlTableState } from "./shared/use-url-table-state.svelte.js"

  // The state lives in the address bar: a link opens the same view.
  const urlQuery = useUrlQuery()
  const {
    pagination,
    sorting,
    columnFilters,
    globalFilter,
    columnVisibility,
    columnPinning,
  } = useUrlTableState(urlQuery, columnIds)

  const query = $derived({
    page: pagination.current.pageIndex,
    pageSize: pagination.current.pageSize,
    sorting: sorting.current,
    search: globalFilter.current,
    columnFilters: columnFilters.current,
    // A picked day is a day where the user is.
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  })
  const answer = useLatest(() => query, fetchProducts)

  // The filters offer what the server counted.
  const columns = $derived(serverColumns(answer.data?.facets))
  const isLoading = $derived(!answer.data && answer.isFetching)
  const total = $derived(answer.data?.total ?? 0)
  const pageCount = $derived(
    answer.data
      ? Math.max(1, Math.ceil(total / pagination.current.pageSize))
      : pagination.current.pageIndex + 1,
  )

  // An old link can name a page that is gone: go to the last one.
  function toLastPage() {
    if (pagination.current.pageIndex >= pageCount)
      pagination.current = { ...pagination.current, pageIndex: pageCount - 1 }
  }
  $effect(() => {
    void answer.data
    untrack(toLastPage)
  })

  function reset() {
    sorting.current = []
    columnFilters.current = []
    globalFilter.current = ""
    columnVisibility.current = {}
    columnPinning.current = { start: [], end: [] }
    pagination.current = { pageIndex: 0, pageSize: 10 }
  }
</script>

<div class="w-full space-y-4">
  {#if answer.error}
    <Alert variant="destructive">
      <CircleAlert />
      <AlertTitle>Error loading data</AlertTitle>
      <AlertDescription>{answer.error}</AlertDescription>
      <AlertAction>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={answer.isFetching}
          onclick={answer.retry}
        >
          Retry
        </Button>
      </AlertAction>
    </Alert>
  {/if}

  <DataTableRoot
    bind:pagination={pagination.current}
    bind:sorting={sorting.current}
    bind:columnFilters={columnFilters.current}
    bind:globalFilter={globalFilter.current}
    bind:columnVisibility={columnVisibility.current}
    bind:columnPinning={columnPinning.current}
    data={answer.data?.data ?? []}
    {columns}
    {isLoading}
    config={{
      manualPagination: true,
      manualSorting: true,
      manualFiltering: true,
      pageCount,
    }}
  >
    {#snippet header({ column })}
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
        {#if ["category", "brand", "inStock"].includes(column.id)}
          <DataTableColumnFacetedFilterMenu />
        {:else if column.id === "price"}
          <DataTableColumnSliderFilterMenu
            range={answer.data?.facets.range.price}
          />
        {:else if column.id === "releaseDate"}
          <DataTableColumnDateFilterMenu />
        {/if}
      </DataTableColumnHeader>
    {/snippet}
    {#snippet categoryCell({ row })}
      {categoryOptions.find(({ value }) => value === row.original.category)
        ?.label}
    {/snippet}
    {#snippet priceCell({ row })}
      <span class="font-medium">${row.original.price.toFixed(2)}</span>
    {/snippet}
    {#snippet stockCell({ row })}
      <span
        class={row.original.stock < 10 ? "font-medium text-destructive" : ""}
      >
        {row.original.stock}
      </span>
    {/snippet}
    {#snippet ratingCell({ row })}
      {row.original.rating} ★
    {/snippet}
    {#snippet inStockCell({ row })}
      <Badge variant={row.original.inStock ? "default" : "secondary"}>
        {row.original.inStock ? "Yes" : "No"}
      </Badge>
    {/snippet}
    {#snippet releaseDateCell({ row })}
      {row.original.releaseDate.toLocaleDateString("en-US")}
    {/snippet}

    <DataTableToolbarSection class="w-full flex-col justify-between gap-2">
      <DataTableToolbarSection class="px-0">
        <DataTableSearchFilter
          placeholder="Search products..."
          isSearching={answer.isFetching && !isLoading}
        />
        <DataTableViewMenu />
      </DataTableToolbarSection>
      <DataTableToolbarSection class="flex-wrap px-0">
        <DataTableFacetedFilter accessorKey="category" multiple />
        <DataTableFacetedFilter accessorKey="brand" multiple />
        <DataTableSortMenu class="ml-auto" />
        <DataTableFilterMenu />
      </DataTableToolbarSection>
    </DataTableToolbarSection>
    <DataTable maxHeight={500}>
      <DataTableHeader />
      <DataTableBody>
        <DataTableSkeleton rows={pagination.current.pageSize} />
        <!-- After an error, no rows does not mean there are none. -->
        {#if answer.data}
          <DataTableEmptyBody>
            <DataTableEmptyMessage>
              <DataTableEmptyIcon>
                <Database class="size-12" />
              </DataTableEmptyIcon>
              <DataTableEmptyTitle>No products found</DataTableEmptyTitle>
              <DataTableEmptyDescription>
                There are no products to display at this time.
              </DataTableEmptyDescription>
            </DataTableEmptyMessage>
            <DataTableEmptyFilteredMessage>
              <DataTableEmptyIcon>
                <SearchX class="size-12" />
              </DataTableEmptyIcon>
              <DataTableEmptyTitle>No matches found</DataTableEmptyTitle>
              <DataTableEmptyDescription>
                Try adjusting your filters or search to find what you're looking
                for.
              </DataTableEmptyDescription>
            </DataTableEmptyFilteredMessage>
          </DataTableEmptyBody>
        {/if}
      </DataTableBody>
    </DataTable>
    <DataTablePagination
      totalCount={total}
      {isLoading}
      isFetching={answer.isFetching}
    />
  </DataTableRoot>

  <!-- Only to look at: what a real Postgres would get. -->
  <Card>
    <CardHeader>
      <CardTitle class="flex items-center gap-2">
        <Database class="size-4" /> Generated SQL
      </CardTitle>
      <CardDescription>
        The statement the guide's Drizzle code makes for this view. Here, a
        mocked query builder runs it in your browser.
      </CardDescription>
      <CardAction>
        <Button type="button" variant="outline" size="sm" onclick={reset}>
          Reset All State
        </Button>
      </CardAction>
    </CardHeader>
    <CardContent class="space-y-3 text-xs">
      <pre class="overflow-auto rounded bg-muted p-2">{answer.data?.debug.sql ??
          "Loading..."}</pre>
      <p>
        <span class="font-medium">Params: </span>
        <code class="break-all">
          {JSON.stringify(answer.data?.debug.params ?? [])}
        </code>
      </p>
      <p class="flex justify-between text-muted-foreground" role="status">
        <span>
          {total} matching rows, showing {answer.data?.data.length ?? 0}
        </span>
        <span>{answer.isFetching ? "Executing..." : "Done"}</span>
      </p>
    </CardContent>
  </Card>
  <UrlCard query={urlQuery.current} />
</div>
