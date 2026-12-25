<script setup lang="ts">
import { Filter, SearchX, UserSearch } from "@lucide/vue"
import DataTableClearFilter from "@/components/niko-table/components/DataTableClearFilter.vue"
import DataTableColumnActions from "@/components/niko-table/components/DataTableColumnActions.vue"
import DataTableColumnDateFilterMenu from "@/components/niko-table/components/DataTableColumnDateFilterMenu.vue"
import DataTableColumnFacetedFilterMenu from "@/components/niko-table/components/DataTableColumnFacetedFilterMenu.vue"
import DataTableColumnFilter from "@/components/niko-table/components/DataTableColumnFilter.vue"
import DataTableColumnFilterTrigger from "@/components/niko-table/components/DataTableColumnFilterTrigger.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnSliderFilterMenu from "@/components/niko-table/components/DataTableColumnSliderFilterMenu.vue"
import DataTableColumnSortMenu from "@/components/niko-table/components/DataTableColumnSortMenu.vue"
import DataTableColumnSortOptions from "@/components/niko-table/components/DataTableColumnSortOptions.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableDateFilter from "@/components/niko-table/components/DataTableDateFilter.vue"
import DataTableEmptyDescription from "@/components/niko-table/components/DataTableEmptyDescription.vue"
import DataTableEmptyFilteredMessage from "@/components/niko-table/components/DataTableEmptyFilteredMessage.vue"
import DataTableEmptyIcon from "@/components/niko-table/components/DataTableEmptyIcon.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTableEmptyTitle from "@/components/niko-table/components/DataTableEmptyTitle.vue"
import DataTableFacetedFilter from "@/components/niko-table/components/DataTableFacetedFilter.vue"
import DataTablePagination from "@/components/niko-table/components/DataTablePagination.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableSliderFilter from "@/components/niko-table/components/DataTableSliderFilter.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTableViewMenu from "@/components/niko-table/components/DataTableViewMenu.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import { FILTER_VARIANTS } from "@/components/niko-table/lib/constants"
import { daysAgo } from "@/components/niko-table/lib/format"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import TableStateCard from "./shared/TableStateCard.vue"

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

<template>
  <DataTableRoot :data="data" :columns="columns">
    <template #header="{ column }">
      <DataTableColumnHeader v-if="column.id === 'brand'">
        <DataTableColumnTitle />
        <!-- The filter and the sort in one menu. -->
        <DataTableColumnActions>
          <DataTableColumnFilter class="border-b p-1">
            <DataTableFacetedFilter accessor-key="brand">
              <template #trigger>
                <DataTableColumnFilterTrigger
                  class="w-full justify-start gap-2"
                >
                  <Filter class="size-3.5" />
                  Filter by brand
                </DataTableColumnFilterTrigger>
              </template>
            </DataTableFacetedFilter>
          </DataTableColumnFilter>
          <DataTableColumnSortOptions />
        </DataTableColumnActions>
      </DataTableColumnHeader>
      <DataTableColumnHeader v-else>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
        <DataTableColumnFacetedFilterMenu
          v-if="['category', 'inStock'].includes(column.id)"
        />
        <DataTableColumnSliderFilterMenu v-else-if="column.id === 'price'" />
        <DataTableColumnDateFilterMenu
          v-else-if="column.id === 'releaseDate'"
        />
      </DataTableColumnHeader>
    </template>
    <template #category-cell="{ row }">{{
      categoryOptions.find(({ value }) => value === row.original.category)
        ?.label
    }}</template>
    <template #price-cell="{ row }">
      <span class="font-medium">${{ row.original.price.toFixed(2) }}</span>
    </template>
    <template #rating-cell="{ row }">
      <span class="flex items-center gap-1">
        {{ row.original.rating }} <span class="text-warning">★</span>
      </span>
    </template>
    <template #inStock-cell="{ row }">
      <Badge :variant="row.original.inStock ? 'default' : 'secondary'">
        {{ row.original.inStock ? "Yes" : "No" }}
      </Badge>
    </template>
    <template #releaseDate-cell="{ row }">{{
      row.original.releaseDate?.toLocaleDateString("en-US") ?? "No date set"
    }}</template>
    <DataTableToolbarSection class="w-full flex-col justify-between gap-2">
      <DataTableToolbarSection class="px-0">
        <DataTableSearchFilter placeholder="Search products..." />
        <DataTableViewMenu />
      </DataTableToolbarSection>
      <DataTableToolbarSection class="px-0">
        <DataTableFacetedFilter accessor-key="category" multiple />
        <DataTableFacetedFilter accessor-key="brand" />
        <DataTableFacetedFilter accessor-key="rating" />
        <DataTableFacetedFilter accessor-key="inStock" />
        <DataTableSliderFilter accessor-key="price" />
        <DataTableDateFilter
          accessor-key="releaseDate"
          multiple
          :options="[{ label: 'No date set', value: 'empty' }]"
        />
        <DataTableClearFilter />
      </DataTableToolbarSection>
    </DataTableToolbarSection>
    <DataTable>
      <DataTableHeader />
      <DataTableBody>
        <DataTableEmptyBody>
          <DataTableEmptyMessage>
            <DataTableEmptyIcon
              ><UserSearch class="size-12"
            /></DataTableEmptyIcon>
            <DataTableEmptyTitle>No products found</DataTableEmptyTitle>
            <DataTableEmptyDescription
              >Get started by adding your first
              product.</DataTableEmptyDescription
            >
          </DataTableEmptyMessage>
          <DataTableEmptyFilteredMessage>
            <DataTableEmptyIcon><SearchX class="size-12" /></DataTableEmptyIcon>
            <DataTableEmptyTitle>No matches found</DataTableEmptyTitle>
            <DataTableEmptyDescription
              >Try adjusting your filters or search to find what you're looking
              for.</DataTableEmptyDescription
            >
          </DataTableEmptyFilteredMessage>
        </DataTableEmptyBody>
      </DataTableBody>
    </DataTable>
    <DataTablePagination />
    <TableStateCard />
  </DataTableRoot>
</template>
