<script setup lang="ts">
import { computed, ref } from "vue"
import { ChevronDown, ChevronRight, SearchX, UserSearch } from "@lucide/vue"
import DataTableColumnActions from "@/components/niko-table/components/DataTableColumnActions.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnSortMenu from "@/components/niko-table/components/DataTableColumnSortMenu.vue"
import DataTableColumnSortOptions from "@/components/niko-table/components/DataTableColumnSortOptions.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableEmptyDescription from "@/components/niko-table/components/DataTableEmptyDescription.vue"
import DataTableEmptyFilteredMessage from "@/components/niko-table/components/DataTableEmptyFilteredMessage.vue"
import DataTableEmptyIcon from "@/components/niko-table/components/DataTableEmptyIcon.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTableEmptyTitle from "@/components/niko-table/components/DataTableEmptyTitle.vue"
import DataTablePagination from "@/components/niko-table/components/DataTablePagination.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTableViewMenu from "@/components/niko-table/components/DataTableViewMenu.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import DataTableVirtualizedBody from "@/components/niko-table/core/DataTableVirtualizedBody.vue"
import type {
  DataTableColumns,
  DataTableInitialState,
} from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"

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

// The same products each time, so the server and the browser agree.
const products = Array.from({ length: 100_000 }, (_, i): Product => {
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

const STATUS = {
  "in-stock": { label: "In Stock", variant: "default" },
  "low-stock": { label: "Low Stock", variant: "secondary" },
  "out-of-stock": { label: "Out of Stock", variant: "destructive" },
} as const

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

// Bind only the state you want to read or change yourself.
const START = {
  globalFilter: "",
  sorting: [],
  columnVisibility: {},
  columnPinning: { start: [], end: [] },
  pagination: { pageIndex: 0, pageSize: 100 },
  expanded: {},
} satisfies DataTableInitialState
const state = ref<DataTableInitialState>({ ...START })

const summary = computed(() => {
  const { globalFilter, sorting, columnVisibility, columnPinning, pagination } =
    state.value
  return {
    "Search query": globalFilter || "None",
    Sorting:
      sorting
        ?.map(({ id, desc }) => `${id} ${desc ? "desc" : "asc"}`)
        .join(", ") || "None",
    "Open rows": Object.keys(state.value.expanded ?? {}).length,
    Page: `${(pagination?.pageIndex ?? 0) + 1} (size ${pagination?.pageSize})`,
    "Hidden columns": Object.values(columnVisibility ?? {}).filter(on => !on)
      .length,
    "Pinned columns": `${columnPinning?.start?.length ?? 0} left, ${columnPinning?.end?.length ?? 0} right`,
  }
})
</script>

<template>
  <div class="w-full space-y-4">
    <DataTableRoot
      v-model:global-filter="state.globalFilter"
      v-model:sorting="state.sorting"
      v-model:column-visibility="state.columnVisibility"
      v-model:column-pinning="state.columnPinning"
      v-model:pagination="state.pagination"
      v-model:expanded="state.expanded"
      :data="products"
      :columns="columns"
      :config="{ autoResetPageIndex: true }"
      :get-row-can-expand="row => row.original.stock > 0"
    >
      <template #header>
        <DataTableColumnHeader>
          <DataTableColumnTitle />
          <DataTableColumnSortMenu />
        </DataTableColumnHeader>
      </template>
      <template #category-header>
        <DataTableColumnHeader>
          <DataTableColumnTitle />
          <DataTableColumnSortMenu />
          <DataTableColumnActions>
            <DataTableColumnSortOptions />
          </DataTableColumnActions>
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
        <DataTableViewMenu />
      </DataTableToolbarSection>
      <!-- It needs a height: without one every row is in view. -->
      <DataTable :height="600">
        <DataTableHeader />
        <DataTableVirtualizedBody :estimate-size="42">
          <DataTableEmptyBody>
            <DataTableEmptyMessage>
              <DataTableEmptyIcon
                ><UserSearch class="size-12"
              /></DataTableEmptyIcon>
              <DataTableEmptyTitle>No products found</DataTableEmptyTitle>
              <DataTableEmptyDescription
                >There are no products to display at this
                time.</DataTableEmptyDescription
              >
            </DataTableEmptyMessage>
            <DataTableEmptyFilteredMessage>
              <DataTableEmptyIcon
                ><SearchX class="size-12"
              /></DataTableEmptyIcon>
              <DataTableEmptyTitle>No matches found</DataTableEmptyTitle>
              <DataTableEmptyDescription
                >Try adjusting your search to find what you're looking
                for.</DataTableEmptyDescription
              >
            </DataTableEmptyFilteredMessage>
          </DataTableEmptyBody>
        </DataTableVirtualizedBody>
      </DataTable>
      <DataTablePagination :page-size-options="[50, 100, 200, 500]" />
    </DataTableRoot>

    <Card>
      <CardHeader>
        <CardTitle>Virtualized Table State</CardTitle>
        <CardDescription>
          The state of a table with
          {{ products.length.toLocaleString("en-US") }} rows
        </CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" @click="state = { ...START }">
            Reset all state
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent class="space-y-4 text-xs">
        <dl
          class="grid grid-cols-[1fr_auto] gap-2 [&_dt]:font-medium [&_dt]:text-muted-foreground"
        >
          <template v-for="(value, name) in summary" :key="name">
            <dt>{{ name }}:</dt>
            <dd class="text-right">{{ value }}</dd>
          </template>
        </dl>
        <Collapsible class="border-t pt-4">
          <CollapsibleTrigger
            class="flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground aria-expanded:[&>svg]:rotate-90"
          >
            <ChevronRight class="size-3.5 transition-transform" />
            View full state object
          </CollapsibleTrigger>
          <CollapsibleContent>
            <pre class="mt-4 overflow-auto rounded bg-muted p-2">{{
              state
            }}</pre>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  </div>
</template>
