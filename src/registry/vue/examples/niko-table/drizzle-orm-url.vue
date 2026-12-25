<script setup lang="ts">
import { computed, watch } from "vue"
import { AlertCircle, Database, SearchX } from "@lucide/vue"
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
import DataTableFacetedFilter from "@/components/niko-table/components/DataTableFacetedFilter.vue"
import DataTableFilterMenu from "@/components/niko-table/components/DataTableFilterMenu.vue"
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
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert"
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
import { fetchProducts } from "./shared/drizzle-server"
import { categoryOptions, columnIds } from "./shared/products"
import { serverColumns } from "./shared/server-columns"
import { useLatest } from "./shared/use-latest"
import UrlCard from "./shared/UrlCard.vue"
import { useUrlQuery } from "./shared/use-url-query"
import { useUrlTableState } from "./shared/use-url-table-state"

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

const query = computed(() => ({
  page: pagination.value.pageIndex,
  pageSize: pagination.value.pageSize,
  sorting: sorting.value,
  search: globalFilter.value,
  columnFilters: columnFilters.value,
  // A picked day is a day where the user is.
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
}))
const {
  data: page,
  error,
  isFetching,
  retry,
} = useLatest(() => query.value, fetchProducts)

// The filters offer what the server counted.
const columns = computed(() => serverColumns(page.value?.facets))
const isLoading = computed(() => !page.value && isFetching.value)
const total = computed(() => page.value?.total ?? 0)
const pageCount = computed(() =>
  page.value
    ? Math.max(1, Math.ceil(total.value / pagination.value.pageSize))
    : pagination.value.pageIndex + 1,
)

// An old link can name a page that is gone: go to the last one.
watch(page, () => {
  if (pagination.value.pageIndex >= pageCount.value) {
    pagination.value = {
      ...pagination.value,
      pageIndex: pageCount.value - 1,
    }
  }
})

function reset() {
  pagination.value = { pageIndex: 0, pageSize: 10 }
  sorting.value = []
  columnFilters.value = []
  globalFilter.value = ""
  columnVisibility.value = {}
  columnPinning.value = { start: [], end: [] }
}
</script>

<template>
  <div class="w-full space-y-4">
    <Alert v-if="error" variant="destructive">
      <AlertCircle />
      <AlertTitle>Error loading data</AlertTitle>
      <AlertDescription>{{ error }}</AlertDescription>
      <AlertAction>
        <Button
          variant="outline"
          size="sm"
          :disabled="isFetching"
          @click="retry"
        >
          Retry
        </Button>
      </AlertAction>
    </Alert>

    <DataTableRoot
      v-model:pagination="pagination"
      v-model:sorting="sorting"
      v-model:column-filters="columnFilters"
      v-model:global-filter="globalFilter"
      v-model:column-visibility="columnVisibility"
      v-model:column-pinning="columnPinning"
      :data="page?.data ?? []"
      :columns="columns"
      :is-loading="isLoading"
      :config="{
        manualPagination: true,
        manualSorting: true,
        manualFiltering: true,
        pageCount,
      }"
    >
      <template #header="{ column }">
        <DataTableColumnHeader>
          <DataTableColumnTitle />
          <DataTableColumnSortMenu />
          <DataTableColumnFacetedFilterMenu
            v-if="['category', 'brand', 'inStock'].includes(column.id)"
          />
          <DataTableColumnSliderFilterMenu
            v-else-if="column.id === 'price'"
            :range="page?.facets.range.price"
          />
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
      <template #rating-cell="{ row }">{{ row.original.rating }} ★</template>
      <template #inStock-cell="{ row }">
        <Badge :variant="row.original.inStock ? 'default' : 'secondary'">
          {{ row.original.inStock ? "Yes" : "No" }}
        </Badge>
      </template>
      <template #releaseDate-cell="{ row }">{{
        row.original.releaseDate.toLocaleDateString("en-US")
      }}</template>

      <DataTableToolbarSection class="w-full flex-col justify-between gap-2">
        <DataTableToolbarSection class="px-0">
          <DataTableSearchFilter
            placeholder="Search products..."
            :is-searching="isFetching && !isLoading"
          />
          <DataTableViewMenu />
        </DataTableToolbarSection>
        <DataTableToolbarSection class="flex-wrap px-0">
          <DataTableFacetedFilter accessor-key="category" multiple />
          <DataTableFacetedFilter accessor-key="brand" multiple />
          <DataTableSortMenu class="ml-auto" />
          <DataTableFilterMenu />
        </DataTableToolbarSection>
      </DataTableToolbarSection>
      <DataTable :max-height="500">
        <DataTableHeader />
        <DataTableBody>
          <DataTableSkeleton :rows="pagination.pageSize" />
          <!-- After an error, no rows does not mean there are none. -->
          <DataTableEmptyBody v-if="page">
            <DataTableEmptyMessage>
              <DataTableEmptyIcon
                ><Database class="size-12"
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
                >Try adjusting your filters or search to find what you're
                looking for.</DataTableEmptyDescription
              >
            </DataTableEmptyFilteredMessage>
          </DataTableEmptyBody>
        </DataTableBody>
      </DataTable>
      <DataTablePagination
        :total-count="total"
        :is-loading="isLoading"
        :is-fetching="isFetching"
      />
    </DataTableRoot>

    <!-- Only to look at: what a real Postgres would get. -->
    <Card>
      <CardHeader>
        <CardTitle class="flex items-center gap-2">
          <Database class="size-4" /> Generated SQL
        </CardTitle>
        <CardDescription>
          The statement the guide's Drizzle code makes for this view. Here, a
          mocked query builder runs it in your browser.
        </CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" @click="reset">
            Reset All State
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent class="space-y-3 text-xs">
        <pre class="overflow-auto rounded bg-muted p-2">{{
          page?.debug.sql ?? "Loading..."
        }}</pre>
        <p>
          <span class="font-medium">Params: </span>
          <code class="break-all">{{ page?.debug.params ?? [] }}</code>
        </p>
        <p class="flex justify-between text-muted-foreground" role="status">
          <span
            >{{ total }} matching rows, showing
            {{ page?.data.length ?? 0 }}</span
          >
          <span>{{ isFetching ? "Executing..." : "Done" }}</span>
        </p>
      </CardContent>
    </Card>
    <UrlCard :query="urlQuery" />
  </div>
</template>
