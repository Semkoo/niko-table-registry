<script lang="ts">
  import { onMount } from "svelte"
  import ChevronDown from "@lucide/svelte/icons/chevron-down"
  import ChevronRight from "@lucide/svelte/icons/chevron-right"
  import PackageSearch from "@lucide/svelte/icons/package-search"
  import SearchX from "@lucide/svelte/icons/search-x"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/data-table-column-sort-menu.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/data-table-empty-description.svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/data-table-empty-filtered-message.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/data-table-empty-icon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/data-table-empty-message.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/data-table-empty-title.svelte"
  import DataTableFacetedFilter from "#lib/components/niko-table/components/data-table-faceted-filter.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/data-table-search-filter.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/data-table-toolbar-section.svelte"
  import DataTableViewMenu from "#lib/components/niko-table/components/data-table-view-menu.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableLoadingMore from "#lib/components/niko-table/core/data-table-loading-more.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableSkeleton from "#lib/components/niko-table/core/data-table-skeleton.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/data-table-virtualized-body.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import TableStateCard from "./shared/table-state-card.svelte"

  type Product = {
    id: string
    name: string
    category: string
    brand: string
    price: number
    stock: number
    rating: number
    revenue: number
    status: "in-stock" | "low-stock" | "out-of-stock"
    released: string
  }

  const CATEGORIES = [
    "Electronics",
    "Clothing",
    "Food",
    "Books",
    "Sports",
    "Home",
    "Toys",
    "Beauty",
  ]
  const BRANDS = [
    "Apple",
    "Samsung",
    "Nike",
    "Adidas",
    "Sony",
    "LG",
    "Dell",
    "HP",
  ]

  const pick = (list: string[], i: number) => list[i % list.length] ?? ""

  /** Stands in for your server. The same products each time, so nothing jumps. */
  const TOTAL = 5000
  const PAGE_SIZE = 100
  const SERVER_ROWS = Array.from({ length: TOTAL }, (_, i): Product => {
    const stock = (i * 37) % 150
    const price = ((i * 13) % 490) + 10
    return {
      id: `product-${i + 1}`,
      name: `Product ${i + 1}`,
      category: pick(CATEGORIES, i),
      brand: pick(BRANDS, i),
      price,
      stock,
      rating: ((i * 7) % 5) + 1,
      revenue: price * stock,
      status:
        stock === 0 ? "out-of-stock" : stock < 20 ? "low-stock" : "in-stock",
      released: new Date(
        Date.UTC(2024, (i * 3) % 12, ((i * 7) % 28) + 1),
      ).toISOString(),
    }
  })
  const fetchPage = (offset: number) =>
    new Promise<Product[]>(resolve =>
      setTimeout(
        () => resolve(SERVER_ROWS.slice(offset, offset + PAGE_SIZE)),
        800,
      ),
    )

  let products = $state.raw<Product[]>([])
  let isFetching = $state(false)
  let isFirstLoad = $state(true)
  const hasMore = $derived(products.length < TOTAL)

  async function loadMore() {
    // The end can be near more than once: one request at a time, and none at the end.
    if (isFetching || !hasMore) return
    isFetching = true
    try {
      const page = await fetchPage(products.length)
      products = [...products, ...page]
      isFirstLoad = false
    } finally {
      isFetching = false
    }
  }
  onMount(() => void loadMore())

  const STATUS = {
    "in-stock": { label: "In Stock", variant: "default" },
    "low-stock": { label: "Low Stock", variant: "secondary" },
    "out-of-stock": { label: "Out of Stock", variant: "destructive" },
  } as const
  const statusOptions = Object.entries(STATUS).map(([value, { label }]) => ({
    label,
    value,
  }))

  const day = (date: string) =>
    new Date(date).toLocaleDateString("en-US", { timeZone: "UTC" })

  const columns: DataTableColumns<Product> = [
    { id: "expand", size: 50, enableSorting: false, enableHiding: false },
    { accessorKey: "name" },
    { accessorKey: "category" },
    { accessorKey: "price", meta: { variant: "number" } },
    { accessorKey: "stock", meta: { variant: "number" } },
    { accessorKey: "status" },
    { accessorKey: "brand" },
    { accessorKey: "rating", meta: { variant: "number" } },
    { accessorKey: "revenue", meta: { variant: "number" } },
    {
      accessorKey: "released",
      meta: { label: "Release Date", variant: "date" },
    },
  ]
</script>

<DataTableRoot
  data={products}
  {columns}
  isLoading={isFirstLoad}
  getRowCanExpand={row => row.original.stock > 0}
>
  {#snippet header()}
    <DataTableColumnHeader>
      <DataTableColumnTitle /><DataTableColumnSortMenu />
    </DataTableColumnHeader>
  {/snippet}
  {#snippet expandHeader()}<span class="sr-only">Details</span>{/snippet}
  {#snippet expandCell({ row })}
    {#if row.getCanExpand()}
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        class="size-6"
        aria-expanded={row.getIsExpanded()}
        aria-label={`Details of ${row.original.name}`}
        onclick={() => row.toggleExpanded()}
      >
        {#if row.getIsExpanded()}<ChevronDown />{:else}<ChevronRight />{/if}
      </Button>
    {/if}
  {/snippet}
  {#snippet nameCell({ row })}
    <span class="font-medium">{row.original.name}</span>
  {/snippet}
  {#snippet priceCell({ row })}
    <span class="font-mono">${row.original.price.toFixed(2)}</span>
  {/snippet}
  {#snippet statusCell({ row })}
    <Badge variant={STATUS[row.original.status].variant}>
      {STATUS[row.original.status].label}
    </Badge>
  {/snippet}
  {#snippet ratingCell({ row })}{row.original.rating} ★{/snippet}
  {#snippet revenueCell({ row })}
    <span class="font-mono">
      ${row.original.revenue.toLocaleString("en-US")}
    </span>
  {/snippet}
  {#snippet releasedCell({ row })}{day(row.original.released)}{/snippet}

  <!-- What an open row shows. It can be of any height. -->
  {#snippet expandedRow({ row })}
    <div class="bg-muted/30 p-4">
      <h3 class="font-semibold">Product Details</h3>
      <dl
        class="mt-1 grid grid-cols-[auto_1fr] gap-x-2 text-sm [&>dt]:text-muted-foreground"
      >
        <dt>ID:</dt>
        <dd>{row.original.id}</dd>
        <dt>Category:</dt>
        <dd>{row.original.category}</dd>
        <dt>Price:</dt>
        <dd>${row.original.price.toFixed(2)}</dd>
        <dt>Stock:</dt>
        <dd>{row.original.stock}</dd>
      </dl>
    </div>
  {/snippet}

  <DataTableToolbarSection>
    <DataTableSearchFilter class="min-w-48" placeholder="Search products..." />
    <DataTableFacetedFilter
      accessorKey="status"
      title="Status"
      options={statusOptions}
      multiple
    />
    <DataTableViewMenu />
  </DataTableToolbarSection>
  <!-- It needs a height: without one there is nothing to scroll. -->
  <DataTable height={600}>
    <DataTableHeader />
    <DataTableVirtualizedBody
      estimateSize={42}
      prefetchThreshold={15}
      onNearEnd={loadMore}
    >
      <DataTableSkeleton rows={15} />
      <DataTableEmptyBody>
        <DataTableEmptyMessage>
          <DataTableEmptyIcon>
            <PackageSearch class="size-12" />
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
            Try adjusting your search to find what you're looking for.
          </DataTableEmptyDescription>
        </DataTableEmptyFilteredMessage>
      </DataTableEmptyBody>
      <DataTableLoadingMore isFetching={isFetching && !isFirstLoad}>
        Loading more products...
      </DataTableLoadingMore>
    </DataTableVirtualizedBody>
  </DataTable>
  <p class="text-right text-xs text-muted-foreground">
    Loaded {products.length} of {TOTAL} products{hasMore
      ? ""
      : ", end of results"}
  </p>
  <TableStateCard />
</DataTableRoot>
