<script lang="ts">
  /**
   * The table of the showcase. Its rows are all here, or it asks the mock server
   * for one page at a time. Nest the filters in it.
   */
  import { untrack, type Snippet } from "svelte"
  import SearchX from "@lucide/svelte/icons/search-x"
  import UserSearch from "@lucide/svelte/icons/user-search"
  import type { ColumnFiltersState, SortingState } from "@tanstack/svelte-table"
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
  import type { GlobalFilter } from "#lib/components/niko-table/types.js"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { categoryOptions, type Product } from "../shared/products.js"
  import { useLatest } from "../shared/use-latest.svelte.js"
  import { columns } from "./products.js"
  import { queryProducts } from "./query-products.js"

  let {
    rows,
    source,
    children,
  }: {
    rows: Product[]
    /** Where the rows are. Put the table in a `{#key}` block to change it. */
    source: "server" | "client"
    children: Snippet
  } = $props()

  // The server needs these, so they live here and not in the table.
  let pagination = $state.raw({ pageIndex: 0, pageSize: 10 })
  let sorting = $state.raw<SortingState>([])
  let columnFilters = $state.raw<ColumnFiltersState>([])
  let globalFilter = $state.raw<GlobalFilter>("")

  // Other rows: start at the first page.
  function toFirstPage() {
    pagination = { ...pagination, pageIndex: 0 }
  }

  /** Not there when the rows are in the browser. */
  const server =
    untrack(() => source) === "server"
      ? useLatest(
          () => ({
            page: pagination.pageIndex,
            pageSize: pagination.pageSize,
            sorting,
            search: globalFilter,
            columnFilters,
          }),
          (query, signal) => queryProducts(rows, query, signal),
        )
      : undefined
  const isLoading = $derived(!!server && !server.data)
  const total = $derived(server?.data?.total)
</script>

<DataTableRoot
  bind:pagination
  bind:sorting
  bind:columnFilters
  bind:globalFilter
  onSortingChange={toFirstPage}
  onColumnFiltersChange={toFirstPage}
  onGlobalFilterChange={toFirstPage}
  data={server ? (server.data?.data ?? []) : rows}
  {columns}
  {isLoading}
  config={server && {
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    pageCount: Math.max(1, Math.ceil((total ?? 0) / pagination.pageSize)),
  }}
>
  {#snippet header({ column })}
    <DataTableColumnHeader>
      <DataTableColumnTitle />
      <DataTableColumnSortMenu />
      {#if ["category", "brand", "inStock"].includes(column.id)}
        <DataTableColumnFacetedFilterMenu
          multiple={column.id !== "inStock"}
          showCounts={!server}
          limitToFilteredRows={false}
        />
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
    <span class={row.original.stock < 10 ? "font-medium text-destructive" : ""}>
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

  <DataTableToolbarSection>
    <DataTableToolbarSection class="flex-wrap px-0">
      <!-- With every filter style, so a search never hides. -->
      <DataTableSearchFilter
        placeholder="Search products..."
        isSearching={server?.isFetching && !isLoading}
        class="max-sm:basis-full"
      />
      {@render children()}
      <div class="ml-auto flex items-center gap-2">
        <DataTableSortMenu />
        <DataTableViewMenu />
      </div>
    </DataTableToolbarSection>
  </DataTableToolbarSection>
  <DataTable>
    <DataTableHeader />
    <DataTableBody>
      <DataTableSkeleton rows={pagination.pageSize} />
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
    </DataTableBody>
  </DataTable>
  <DataTablePagination
    totalCount={total}
    {isLoading}
    isFetching={server?.isFetching}
  />
</DataTableRoot>
