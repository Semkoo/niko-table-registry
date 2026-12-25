<script setup lang="ts">
import { computed, onMounted, ref } from "vue"
import { ChevronDown, ChevronRight, PackageSearch, SearchX } from "@lucide/vue"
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
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableLoadingMore from "@/components/niko-table/core/DataTableLoadingMore.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import DataTableSkeleton from "@/components/niko-table/core/DataTableSkeleton.vue"
import DataTableVirtualizedBody from "@/components/niko-table/core/DataTableVirtualizedBody.vue"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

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

const products = ref<Product[]>([])
const isFetching = ref(false)
const isFirstLoad = ref(true)
const hasMore = computed(() => products.value.length < TOTAL)

async function loadMore() {
  // The end can be near more than once: one request at a time, and none at the end.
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
  { accessorKey: "released", meta: { label: "Release Date", variant: "date" } },
]
</script>

<template>
  <DataTableRoot
    :data="products"
    :columns="columns"
    :is-loading="isFirstLoad"
    :get-row-can-expand="row => row.original.stock > 0"
  >
    <template #header>
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
      </DataTableColumnHeader>
    </template>
    <template #expand-header><span class="sr-only">Details</span></template>
    <template #expand-cell="{ row }">
      <Button
        v-if="row.getCanExpand()"
        variant="ghost"
        size="icon-sm"
        class="size-6"
        :aria-expanded="row.getIsExpanded()"
        :aria-label="`Details of ${row.original.name}`"
        @click="row.toggleExpanded()"
      >
        <ChevronDown v-if="row.getIsExpanded()" />
        <ChevronRight v-else />
      </Button>
    </template>
    <template #name-cell="{ row }"
      ><span class="font-medium">{{ row.original.name }}</span></template
    >
    <template #price-cell="{ row }"
      ><span class="font-mono"
        >${{ row.original.price.toFixed(2) }}</span
      ></template
    >
    <template #status-cell="{ row }">
      <Badge :variant="STATUS[row.original.status].variant">{{
        STATUS[row.original.status].label
      }}</Badge>
    </template>
    <template #rating-cell="{ row }">{{ row.original.rating }} ★</template>
    <template #revenue-cell="{ row }"
      ><span class="font-mono"
        >${{ row.original.revenue.toLocaleString("en-US") }}</span
      ></template
    >
    <template #released-cell="{ row }">{{
      day(row.original.released)
    }}</template>

    <!-- What an open row shows. It can be of any height. -->
    <template #expanded="{ row }">
      <div class="bg-muted/30 p-4">
        <h3 class="font-semibold">Product Details</h3>
        <dl
          class="grid grid-cols-[auto_1fr] gap-x-2 text-sm [&_dt]:text-muted-foreground"
        >
          <dt>ID:</dt>
          <dd>{{ row.original.id }}</dd>
          <dt>Category:</dt>
          <dd>{{ row.original.category }}</dd>
          <dt>Price:</dt>
          <dd>${{ row.original.price.toFixed(2) }}</dd>
          <dt>Stock:</dt>
          <dd>{{ row.original.stock }}</dd>
        </dl>
      </div>
    </template>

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
    <DataTable :height="600">
      <DataTableHeader />
      <DataTableVirtualizedBody
        :estimate-size="42"
        :prefetch-threshold="15"
        @near-end="loadMore"
      >
        <DataTableSkeleton :rows="15" />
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
      </DataTableVirtualizedBody>
    </DataTable>
    <p class="text-right text-xs text-muted-foreground">
      Loaded {{ products.length }} of {{ TOTAL }} products
      <template v-if="!hasMore">(end of results)</template>
    </p>
  </DataTableRoot>
</template>
