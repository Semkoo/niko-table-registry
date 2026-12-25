<script lang="ts">
  import SearchX from "@lucide/svelte/icons/search-x"
  import UserSearch from "@lucide/svelte/icons/user-search"
  import DataTableColumnDateFilterMenu from "#lib/components/niko-table/components/DataTableColumnDateFilterMenu.svelte"
  import DataTableColumnFacetedFilterMenu from "#lib/components/niko-table/components/DataTableColumnFacetedFilterMenu.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/DataTableColumnHeader.svelte"
  import DataTableColumnSliderFilterMenu from "#lib/components/niko-table/components/DataTableColumnSliderFilterMenu.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/DataTableColumnSortMenu.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/DataTableColumnTitle.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/DataTableEmptyDescription.svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/DataTableEmptyFilteredMessage.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/DataTableEmptyIcon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/DataTableEmptyMessage.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/DataTableEmptyTitle.svelte"
  import DataTableFilterMenu from "#lib/components/niko-table/components/DataTableFilterMenu.svelte"
  import DataTableInlineFilter from "#lib/components/niko-table/components/DataTableInlineFilter.svelte"
  import DataTablePagination from "#lib/components/niko-table/components/DataTablePagination.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/DataTableSearchFilter.svelte"
  import DataTableSortMenu from "#lib/components/niko-table/components/DataTableSortMenu.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/DataTableToolbarSection.svelte"
  import DataTableViewMenu from "#lib/components/niko-table/components/DataTableViewMenu.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/DataTableEmptyBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import { getSearchText } from "#lib/components/niko-table/lib/data-table.js"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    categoryOptions,
    columnIds,
    columns,
    products,
  } from "./shared/products.js"
  import TableStateCard from "./shared/TableStateCard.svelte"
  import UrlCard from "./shared/UrlCard.svelte"
  import { useUrlParam, useUrlQuery } from "./shared/use-url-query.svelte.js"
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

  const modeInUrl = useUrlParam(urlQuery, "mode")
  const filterMode = $derived(
    modeInUrl.current === "inline" ? "inline" : "standard",
  )
  function changeFilterMode(mode: "standard" | "inline") {
    if (mode === filterMode) return
    // The two take different filters, so they start empty.
    columnFilters.current = []
    globalFilter.current = getSearchText(globalFilter.current)
    modeInUrl.current = mode === "inline" ? mode : ""
  }
</script>

<div class="w-full space-y-4">
  <!-- Two buttons: the address says which one is on. -->
  <div
    role="group"
    aria-label="Filter mode"
    class="inline-flex items-center rounded-lg bg-muted p-[3px]"
  >
    {#each ["standard", "inline"] as const as mode (mode)}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        class="h-7 capitalize aria-pressed:bg-background aria-pressed:shadow-sm"
        aria-pressed={filterMode === mode}
        onclick={() => changeFilterMode(mode)}
      >
        {mode} Filters
      </Button>
    {/each}
  </div>

  <DataTableRoot
    data={products}
    {columns}
    bind:pagination={pagination.current}
    bind:sorting={sorting.current}
    bind:columnFilters={columnFilters.current}
    bind:globalFilter={globalFilter.current}
    bind:columnVisibility={columnVisibility.current}
    bind:columnPinning={columnPinning.current}
  >
    {#snippet header({ column })}
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
        {#if ["category", "brand", "inStock"].includes(column.id)}
          <DataTableColumnFacetedFilterMenu />
        {:else if column.id === "price"}
          <DataTableColumnSliderFilterMenu />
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
      <span class="flex items-center gap-1">
        {row.original.rating} <span class="text-warning">★</span>
      </span>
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
        <DataTableSearchFilter placeholder="Search products..." />
        <DataTableViewMenu />
      </DataTableToolbarSection>
      <DataTableToolbarSection class="px-0">
        {#if filterMode === "inline"}
          <DataTableInlineFilter />
        {:else}
          <DataTableSortMenu class="ml-auto" />
          <DataTableFilterMenu />
        {/if}
      </DataTableToolbarSection>
    </DataTableToolbarSection>
    <DataTable>
      <DataTableHeader />
      <DataTableBody>
        <DataTableEmptyBody>
          <DataTableEmptyMessage>
            <DataTableEmptyIcon>
              <UserSearch class="size-12" />
            </DataTableEmptyIcon>
            <DataTableEmptyTitle>No products found</DataTableEmptyTitle>
            <DataTableEmptyDescription>
              There are no products to display at this time.
            </DataTableEmptyDescription>
          </DataTableEmptyMessage>
          <DataTableEmptyFilteredMessage>
            <DataTableEmptyIcon><SearchX class="size-12" /></DataTableEmptyIcon>
            <DataTableEmptyTitle>No matches found</DataTableEmptyTitle>
            <DataTableEmptyDescription>
              Try adjusting your filters or search to find what you're looking
              for.
            </DataTableEmptyDescription>
          </DataTableEmptyFilteredMessage>
        </DataTableEmptyBody>
      </DataTableBody>
    </DataTable>
    <DataTablePagination />
    <TableStateCard onReset={() => (modeInUrl.current = "")}>
      <dt>Filter mode:</dt>
      <dd>{filterMode}</dd>
      <dt>Address length:</dt>
      <dd>{urlQuery.current.length} characters</dd>
    </TableStateCard>
  </DataTableRoot>
  <UrlCard query={urlQuery.current} />
</div>
