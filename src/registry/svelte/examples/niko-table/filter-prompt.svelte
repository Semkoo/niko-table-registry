<script lang="ts">
  import SearchX from "@lucide/svelte/icons/search-x"
  import UserSearch from "@lucide/svelte/icons/user-search"
  import DataTableClearFilter from "#lib/components/niko-table/components/DataTableClearFilter.svelte"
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
  import DataTableFilterPrompt from "#lib/components/niko-table/components/DataTableFilterPrompt.svelte"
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
  import TableFilterPromptInput from "#lib/components/niko-table/filters/TableFilterPromptInput.svelte"
  import TableFilterPromptSetup from "#lib/components/niko-table/filters/TableFilterPromptSetup.svelte"
  import TableFilterPromptStatus from "#lib/components/niko-table/filters/TableFilterPromptStatus.svelte"
  import { FILTER_VARIANTS } from "#lib/components/niko-table/lib/constants.js"
  import { builtInModel } from "#lib/components/niko-table/lib/filter-prompt-models.js"
  import { webLlmModel } from "#lib/components/niko-table/lib/filter-prompt-web-llm.js"
  import { daysAgo } from "#lib/components/niko-table/lib/format.js"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Badge } from "#lib/components/ui/badge/index.js"

  type Product = {
    id: string
    name: string
    category: string
    brand: string
    price: number
    stock: number
    rating: number
    inStock: boolean
    releaseDate: Date
  }

  // The browser's own model when it has one, else one that downloads on request.
  const models = [builtInModel(), webLlmModel()]

  const categoryOptions = [
    { label: "Electronics", value: "electronics" },
    { label: "Clothing", value: "clothing" },
    { label: "Home & Garden", value: "home-garden" },
    { label: "Sports", value: "sports" },
    { label: "Books", value: "books" },
  ]

  // The model knows a column by its `meta`: its label, its kind and its choices.
  const columns: DataTableColumns<Product> = [
    {
      accessorKey: "name",
      meta: { label: "Product Name", variant: FILTER_VARIANTS.TEXT },
    },
    {
      accessorKey: "category",
      meta: {
        label: "Category",
        variant: FILTER_VARIANTS.SELECT,
        options: categoryOptions,
        mergeStrategy: "augment",
      },
    },
    {
      accessorKey: "brand",
      // No options: they come from the rows.
      meta: { label: "Brand", variant: FILTER_VARIANTS.SELECT },
    },
    {
      accessorKey: "price",
      meta: { label: "Price", unit: "$", variant: FILTER_VARIANTS.NUMBER },
    },
    {
      accessorKey: "stock",
      meta: { label: "Stock", variant: FILTER_VARIANTS.NUMBER },
    },
    {
      accessorKey: "rating",
      meta: { label: "Rating", variant: FILTER_VARIANTS.NUMBER },
    },
    {
      accessorKey: "inStock",
      meta: { label: "In Stock", variant: FILTER_VARIANTS.BOOLEAN },
    },
    {
      accessorKey: "releaseDate",
      meta: { label: "Release Date", variant: FILTER_VARIANTS.DATE },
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
      releaseDate: daysAgo(150),
    },
  ]
</script>

<DataTableRoot {data} {columns}>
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
    <DataTableFilterPrompt {models}>
      <TableFilterPromptInput
        placeholder="Try: electronics under $1,500, in stock"
      />
      <TableFilterPromptSetup>
        <p>
          You can also
          <a
            href="https://niko-table.com/svelte/examples/filter-prompt-table#use-your-own-model"
            class="underline underline-offset-4 hover:text-foreground"
          >
            connect your own model
          </a>, such as Ollama or a hosted AI API.
        </p>
      </TableFilterPromptSetup>
      <TableFilterPromptStatus />
    </DataTableFilterPrompt>
    <DataTableSearchFilter
      placeholder="Search products..."
      class="max-sm:basis-full"
    />
    <DataTableClearFilter />
    <DataTableViewMenu />
    <DataTableSortMenu />
    <DataTableFilterMenu />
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
</DataTableRoot>
