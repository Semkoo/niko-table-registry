<script lang="ts">
  import Funnel from "@lucide/svelte/icons/funnel"
  import SearchX from "@lucide/svelte/icons/search-x"
  import UserSearch from "@lucide/svelte/icons/user-search"
  import DataTableClearFilter from "#lib/components/niko-table/components/data-table-clear-filter.svelte"
  import DataTableColumnActions from "#lib/components/niko-table/components/data-table-column-actions.svelte"
  import DataTableColumnDateFilterMenu from "#lib/components/niko-table/components/data-table-column-date-filter-menu.svelte"
  import DataTableColumnFacetedFilterMenu from "#lib/components/niko-table/components/data-table-column-faceted-filter-menu.svelte"
  import DataTableColumnFilter from "#lib/components/niko-table/components/data-table-column-filter.svelte"
  import DataTableColumnFilterTrigger from "#lib/components/niko-table/components/data-table-column-filter-trigger.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnSliderFilterMenu from "#lib/components/niko-table/components/data-table-column-slider-filter-menu.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/data-table-column-sort-menu.svelte"
  import DataTableColumnSortOptions from "#lib/components/niko-table/components/data-table-column-sort-options.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTableDateFilter from "#lib/components/niko-table/components/data-table-date-filter.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/data-table-empty-description.svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/data-table-empty-filtered-message.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/data-table-empty-icon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/data-table-empty-message.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/data-table-empty-title.svelte"
  import DataTableFacetedFilter from "#lib/components/niko-table/components/data-table-faceted-filter.svelte"
  import DataTablePagination from "#lib/components/niko-table/components/data-table-pagination.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/data-table-search-filter.svelte"
  import DataTableSliderFilter from "#lib/components/niko-table/components/data-table-slider-filter.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/data-table-toolbar-section.svelte"
  import DataTableViewMenu from "#lib/components/niko-table/components/data-table-view-menu.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import { FILTER_VARIANTS } from "#lib/components/niko-table/lib/constants.js"
  import { daysAgo } from "#lib/components/niko-table/lib/format.js"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import TableStateCard from "./shared/table-state-card.svelte"

  type Product = {
    id: string
    name: string
    category: string
    brand: string
    price: number
    stock: number
    rating: number
    inStock: boolean
    /** `null`: no date set yet. */
    releaseDate: Date | null
  }

  const categoryOptions = [
    { label: "Electronics", value: "electronics" },
    { label: "Clothing", value: "clothing" },
    { label: "Home & Garden", value: "home-garden" },
    { label: "Sports", value: "sports" },
    { label: "Books", value: "books" },
  ]

  const columns: DataTableColumns<Product> = [
    { accessorKey: "name", meta: { label: "Product Name" } },
    {
      accessorKey: "category",
      // "augment": your labels, with counts from the rows.
      meta: { options: categoryOptions, mergeStrategy: "augment" },
    },
    // No options: they come from the rows.
    { accessorKey: "brand" },
    {
      accessorKey: "price",
      meta: { unit: "$", variant: FILTER_VARIANTS.RANGE },
    },
    {
      accessorKey: "stock",
      meta: { variant: FILTER_VARIANTS.NUMBER },
    },
    {
      accessorKey: "rating",
      meta: { variant: FILTER_VARIANTS.NUMBER },
    },
    {
      accessorKey: "inStock",
      meta: {
        label: "In Stock",
        options: [
          { label: "In Stock", value: "true" },
          { label: "Out of Stock", value: "false" },
        ],
      },
    },
    {
      accessorKey: "releaseDate",
      meta: { label: "Release Date", variant: FILTER_VARIANTS.DATE_RANGE },
    },
  ]

  const data: Product[] = [
    {
      id: "1",
      name: "iPhone 15 Pro",
      category: "electronics",
      brand: "apple",
      price: 999,
      stock: 45,
      rating: 5,
      inStock: true,
      releaseDate: daysAgo(5),
    },
    {
      id: "2",
      name: "Galaxy S24 Ultra",
      category: "electronics",
      brand: "samsung",
      price: 1199,
      stock: 32,
      rating: 5,
      inStock: true,
      releaseDate: daysAgo(10),
    },
    {
      id: "3",
      name: "Air Jordan 1",
      category: "sports",
      brand: "nike",
      price: 170,
      stock: 8,
      rating: 4,
      inStock: true,
      releaseDate: daysAgo(25),
    },
    {
      id: "4",
      name: "Ultraboost 23",
      category: "sports",
      brand: "adidas",
      price: 190,
      stock: 15,
      rating: 4,
      inStock: true,
      releaseDate: daysAgo(50),
    },
    {
      id: "5",
      name: "PlayStation 5",
      category: "electronics",
      brand: "sony",
      price: 499,
      stock: 0,
      rating: 5,
      inStock: false,
      releaseDate: daysAgo(365),
    },
    {
      id: "6",
      name: "OLED C3 TV",
      category: "electronics",
      brand: "lg",
      price: 1499,
      stock: 12,
      rating: 5,
      inStock: true,
      releaseDate: daysAgo(90),
    },
    {
      id: "7",
      name: "XPS 15 Laptop",
      category: "electronics",
      brand: "dell",
      price: 1899,
      stock: 20,
      rating: 4,
      inStock: true,
      releaseDate: daysAgo(120),
    },
    {
      id: "8",
      name: "Spectre x360",
      category: "electronics",
      brand: "hp",
      price: 1599,
      stock: 18,
      rating: 4,
      inStock: true,
      releaseDate: daysAgo(15),
    },
    {
      id: "9",
      name: "MacBook Pro 16",
      category: "electronics",
      brand: "apple",
      price: 2499,
      stock: 25,
      rating: 5,
      inStock: true,
      releaseDate: daysAgo(30),
    },
    {
      id: "10",
      name: "Galaxy Book3",
      category: "electronics",
      brand: "samsung",
      price: 1399,
      stock: 14,
      rating: 4,
      inStock: true,
      releaseDate: daysAgo(180),
    },
    {
      id: "11",
      name: "Running Shorts",
      category: "clothing",
      brand: "nike",
      price: 45,
      stock: 120,
      rating: 3,
      inStock: true,
      releaseDate: daysAgo(60),
    },
    {
      id: "12",
      name: "Training Jacket",
      category: "clothing",
      brand: "adidas",
      price: 85,
      stock: 65,
      rating: 4,
      inStock: true,
      releaseDate: daysAgo(45),
    },
    {
      id: "13",
      name: "Garden Tools Set",
      category: "home-garden",
      brand: "hp",
      price: 120,
      stock: 30,
      rating: 4,
      inStock: true,
      releaseDate: daysAgo(75),
    },
    {
      id: "14",
      name: "Programming Book",
      category: "books",
      brand: "dell",
      price: 60,
      stock: 50,
      rating: 5,
      inStock: true,
      releaseDate: daysAgo(200),
    },
    {
      id: "15",
      name: "Wireless Mouse",
      category: "electronics",
      brand: "lg",
      price: 35,
      stock: 200,
      rating: 3,
      inStock: true,
      releaseDate: null,
    },
  ]
</script>

<DataTableRoot {data} {columns}>
  {#snippet header({ column })}
    <DataTableColumnHeader>
      <DataTableColumnTitle />
      {#if column.id === "brand"}
        <!-- The filter and the sort in one menu. -->
        <DataTableColumnActions>
          <DataTableColumnFilter class="border-b p-1">
            <DataTableFacetedFilter accessorKey="brand">
              {#snippet trigger({ props })}
                <DataTableColumnFilterTrigger
                  {...props}
                  class="w-full justify-start gap-2"
                >
                  <Funnel class="size-3.5" />
                  Filter by brand
                </DataTableColumnFilterTrigger>
              {/snippet}
            </DataTableFacetedFilter>
          </DataTableColumnFilter>
          <DataTableColumnSortOptions />
        </DataTableColumnActions>
      {:else}
        <DataTableColumnSortMenu />
        {#if column.id === "category" || column.id === "inStock"}
          <DataTableColumnFacetedFilterMenu />
        {:else if column.id === "price"}
          <DataTableColumnSliderFilterMenu />
        {:else if column.id === "releaseDate"}
          <DataTableColumnDateFilterMenu />
        {/if}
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
    {row.original.releaseDate?.toLocaleDateString("en-US") ?? "No date set"}
  {/snippet}
  <DataTableToolbarSection class="w-full flex-col justify-between gap-2">
    <DataTableToolbarSection class="px-0">
      <DataTableSearchFilter placeholder="Search products..." />
      <DataTableViewMenu />
    </DataTableToolbarSection>
    <DataTableToolbarSection class="px-0">
      <DataTableFacetedFilter accessorKey="category" multiple />
      <DataTableFacetedFilter accessorKey="brand" />
      <DataTableFacetedFilter accessorKey="rating" />
      <DataTableFacetedFilter accessorKey="inStock" />
      <DataTableSliderFilter accessorKey="price" />
      <DataTableDateFilter
        accessorKey="releaseDate"
        multiple
        options={[{ label: "No date set", value: "empty" }]}
      />
      <DataTableClearFilter />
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
            Get started by adding your first product.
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
  <TableStateCard />
</DataTableRoot>
