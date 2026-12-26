<script setup lang="ts">
/**
 * The table of the showcase. Its rows are all here, or it asks the mock server
 * for one page at a time. Nest the filters in it.
 */
import { computed, ref, watch } from "vue"
import { SearchX, UserSearch } from "@lucide/vue"
import type { ColumnFiltersState, SortingState } from "@tanstack/vue-table"
import DataTableColumnDateFilterMenu from "@/components/niko-table/components/DataTableColumnDateFilterMenu.vue"
import DataTableColumnFacetedFilterMenu from "@/components/niko-table/components/DataTableColumnFacetedFilterMenu.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnSliderFilterMenu from "@/components/niko-table/components/DataTableColumnSliderFilterMenu.vue"
import DataTableColumnSortMenu from "@/components/niko-table/components/DataTableColumnSortMenu.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableEmptyDescription from "@/components/niko-table/components/DataTableEmptyDescription.vue"
import DataTableEmptyFilteredMessage from "@/components/niko-table/components/DataTableEmptyFilteredMessage.vue"
import DataTableEmptyIcon from "@/components/niko-table/components/DataTableEmptyIcon.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTableEmptyTitle from "@/components/niko-table/components/DataTableEmptyTitle.vue"
import DataTablePagination from "@/components/niko-table/components/DataTablePagination.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableSortMenu from "@/components/niko-table/components/DataTableSortMenu.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTableViewMenu from "@/components/niko-table/components/DataTableViewMenu.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import DataTableSkeleton from "@/components/niko-table/core/DataTableSkeleton.vue"
import type { GlobalFilter } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import { categoryOptions, type Product } from "../shared/products"
import { useLatest } from "../shared/use-latest"
import { columns } from "./products"
import { queryProducts } from "./query-products"

const props = defineProps<{
  rows: Product[]
  /** Where the rows are. Give the table another `key` to change it. */
  source: "server" | "client"
}>()
const isServer = props.source === "server"

// The server needs these, so they live here and not in the table.
const pagination = ref({ pageIndex: 0, pageSize: 10 })
const sorting = ref<SortingState>([])
const columnFilters = ref<ColumnFiltersState>([])
const globalFilter = ref<GlobalFilter>("")

// Other rows: start at the first page. "sync", so no request asks for the old
// page with the new filter.
watch(
  [sorting, columnFilters, globalFilter],
  () => (pagination.value = { ...pagination.value, pageIndex: 0 }),
  { flush: "sync" },
)

const server = isServer
  ? useLatest(
      () => ({
        page: pagination.value.pageIndex,
        pageSize: pagination.value.pageSize,
        sorting: sorting.value,
        search: globalFilter.value,
        columnFilters: columnFilters.value,
      }),
      (query, signal) => queryProducts(props.rows, query, signal),
    )
  : undefined
const page = computed(() => server?.data.value)
const isLoading = computed(() => isServer && !page.value)
const config = computed(() =>
  isServer
    ? {
        manualPagination: true,
        manualSorting: true,
        manualFiltering: true,
        pageCount: Math.max(
          1,
          Math.ceil((page.value?.total ?? 0) / pagination.value.pageSize),
        ),
      }
    : undefined,
)
</script>

<template>
  <DataTableRoot
    v-model:pagination="pagination"
    v-model:sorting="sorting"
    v-model:column-filters="columnFilters"
    v-model:global-filter="globalFilter"
    :data="isServer ? (page?.data ?? []) : rows"
    :columns="columns"
    :is-loading="isLoading"
    :config="config"
  >
    <template #header="{ column }">
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
        <DataTableColumnFacetedFilterMenu
          v-if="['category', 'brand', 'inStock'].includes(column.id)"
          :multiple="column.id !== 'inStock'"
          :show-counts="!isServer"
          :limit-to-filtered-rows="false"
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
    <template #stock-cell="{ row }">
      <span
        :class="row.original.stock < 10 && 'font-medium text-destructive'"
        >{{ row.original.stock }}</span
      >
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
      row.original.releaseDate.toLocaleDateString("en-US")
    }}</template>

    <DataTableToolbarSection>
      <DataTableToolbarSection class="flex-wrap px-0">
        <!-- With every filter style, so a search never hides. -->
        <DataTableSearchFilter
          placeholder="Search products..."
          :is-searching="server && !isLoading && server.isFetching.value"
          class="max-sm:basis-full"
        />
        <slot />
        <div class="ml-auto flex items-center gap-2">
          <DataTableSortMenu />
          <DataTableViewMenu />
        </div>
      </DataTableToolbarSection>
    </DataTableToolbarSection>
    <DataTable>
      <DataTableHeader />
      <DataTableBody>
        <DataTableSkeleton :rows="pagination.pageSize" />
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
    <DataTablePagination
      :total-count="page?.total"
      :is-loading="isLoading"
      :is-fetching="server?.isFetching.value"
    />
  </DataTableRoot>
</template>
