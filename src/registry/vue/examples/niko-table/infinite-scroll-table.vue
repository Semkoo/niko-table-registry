<script setup lang="ts">
import { computed, h, onMounted, ref } from "vue"
import { PackageSearch, SearchX } from "@lucide/vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnSortMenu from "@/components/niko-table/components/DataTableColumnSortMenu.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableEmptyDescription from "@/components/niko-table/components/DataTableEmptyDescription.vue"
import DataTableEmptyFilteredMessage from "@/components/niko-table/components/DataTableEmptyFilteredMessage.vue"
import DataTableEmptyIcon from "@/components/niko-table/components/DataTableEmptyIcon.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTableEmptyTitle from "@/components/niko-table/components/DataTableEmptyTitle.vue"
import DataTableFacetedFilter from "@/components/niko-table/components/DataTableFacetedFilter.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTableViewMenu from "@/components/niko-table/components/DataTableViewMenu.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableLoadingMore from "@/components/niko-table/core/DataTableLoadingMore.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import DataTableSkeleton from "@/components/niko-table/core/DataTableSkeleton.vue"
import { FILTER_VARIANTS } from "@/components/niko-table/lib/constants"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"

type Product = {
  id: string
  name: string
  category: string
  brand: string
  price: number
  stock: number
  rating: number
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
const TOTAL = 500
const PAGE_SIZE = 20
const SERVER_ROWS = Array.from({ length: TOTAL }, (_, i): Product => {
  const stock = (i * 37) % 150
  return {
    id: `product-${i + 1}`,
    name: `Product ${i + 1}`,
    category: pick(CATEGORIES, i),
    brand: pick(BRANDS, i),
    price: ((i * 13) % 490) + 10,
    stock,
    rating: ((i * 7) % 5) + 1,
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

const products = ref<Product[]>([])
const isFetching = ref(false)
const isFirstLoad = ref(true)
const hasMore = computed(() => products.value.length < TOTAL)

async function loadMore() {
  // Scrolling asks many times: one request at a time, and none at the end.
  if (isFetching.value || !hasMore.value) return
  isFetching.value = true
  try {
    products.value.push(...(await fetchPage(products.value.length)))
    isFirstLoad.value = false
  } finally {
    isFetching.value = false
  }
}
onMounted(loadMore)

const STATUS = {
  "in-stock": { label: "In Stock", variant: "default" },
  "low-stock": { label: "Low Stock", variant: "secondary" },
  "out-of-stock": { label: "Out of Stock", variant: "destructive" },
} as const
const statusOptions = Object.entries(STATUS).map(([value, { label }]) => ({
  label,
  value,
}))

const sortHeader = () =>
  h(DataTableColumnHeader, () => [
    h(DataTableColumnTitle),
    h(DataTableColumnSortMenu),
  ])
const { NUMBER, DATE } = FILTER_VARIANTS

const columns: DataTableColumns<Product> = [
  {
    accessorKey: "name",
    header: sortHeader,
    cell: ({ row }) => h("div", { class: "font-medium" }, row.original.name),
  },
  { accessorKey: "category", header: sortHeader },
  {
    accessorKey: "price",
    header: sortHeader,
    meta: { variant: NUMBER },
    cell: ({ row }) =>
      h("div", { class: "font-mono" }, `$${row.original.price.toFixed(2)}`),
  },
  { accessorKey: "stock", header: sortHeader, meta: { variant: NUMBER } },
  {
    accessorKey: "status",
    header: sortHeader,
    cell: ({ row }) => {
      const { label, variant } = STATUS[row.original.status]
      return h(Badge, { variant }, () => label)
    },
  },
  { accessorKey: "brand", header: sortHeader },
  {
    accessorKey: "rating",
    header: sortHeader,
    meta: { variant: NUMBER },
    cell: ({ row }) => `${row.original.rating} ★`,
  },
  {
    accessorKey: "released",
    header: sortHeader,
    meta: { label: "Release Date", variant: DATE },
    cell: ({ row }) =>
      new Date(row.original.released).toLocaleDateString("en-US", {
        timeZone: "UTC",
      }),
  },
]
</script>

<template>
  <DataTableRoot :data="products" :columns="columns" :is-loading="isFirstLoad">
    <DataTableToolbarSection>
      <DataTableSearchFilter placeholder="Search products..." />
      <DataTableFacetedFilter
        accessor-key="status"
        title="Status"
        :options="statusOptions"
        multiple
      />
      <DataTableViewMenu />
    </DataTableToolbarSection>
    <!-- It needs a height: without one there is nothing to scroll. -->
    <DataTable :height="500">
      <DataTableHeader />
      <DataTableBody :scroll-threshold="200" @scrolled-bottom="loadMore">
        <DataTableSkeleton :rows="10" />
        <DataTableEmptyBody>
          <DataTableEmptyMessage>
            <DataTableEmptyIcon
              ><PackageSearch class="size-12"
            /></DataTableEmptyIcon>
            <DataTableEmptyTitle>No products found</DataTableEmptyTitle>
            <DataTableEmptyDescription
              >There are no products to display at this
              time.</DataTableEmptyDescription
            >
          </DataTableEmptyMessage>
          <DataTableEmptyFilteredMessage>
            <DataTableEmptyIcon><SearchX class="size-12" /></DataTableEmptyIcon>
            <DataTableEmptyTitle>No matches found</DataTableEmptyTitle>
            <DataTableEmptyDescription
              >Try adjusting your search to find what you're looking
              for.</DataTableEmptyDescription
            >
          </DataTableEmptyFilteredMessage>
        </DataTableEmptyBody>
        <DataTableLoadingMore :is-fetching="isFetching && !isFirstLoad">
          Loading more products...
        </DataTableLoadingMore>
      </DataTableBody>
    </DataTable>
    <p class="text-right text-xs text-muted-foreground">
      Loaded {{ products.length }} of {{ TOTAL }} products
    </p>
  </DataTableRoot>
</template>
