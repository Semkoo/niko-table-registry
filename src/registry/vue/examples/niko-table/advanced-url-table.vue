<script setup lang="ts">
import { computed } from "vue"
import { SearchX, UserSearch } from "@lucide/vue"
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
import DataTableFilterMenu from "@/components/niko-table/components/DataTableFilterMenu.vue"
import DataTableInlineFilter from "@/components/niko-table/components/DataTableInlineFilter.vue"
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
import { getSearchText } from "@/components/niko-table/lib/data-table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  categoryOptions,
  columnIds,
  columns,
  products,
} from "./shared/products"
import TableStateCard from "./shared/TableStateCard.vue"
import UrlCard from "./shared/UrlCard.vue"
import { useUrlParam, useUrlQuery } from "./shared/use-url-query"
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

const modeInUrl = useUrlParam(urlQuery, "mode")
const filterMode = computed(() =>
  modeInUrl.value === "inline" ? "inline" : "standard",
)
function changeFilterMode(mode: "standard" | "inline") {
  if (mode === filterMode.value) return
  // The two take different filters, so they start empty.
  columnFilters.value = []
  globalFilter.value = getSearchText(globalFilter.value)
  modeInUrl.value = mode === "inline" ? mode : ""
}
</script>

<template>
  <div class="w-full space-y-4">
    <!-- Two buttons: the address says which one is on. -->
    <div
      role="group"
      aria-label="Filter mode"
      class="inline-flex items-center rounded-lg bg-muted p-[3px]"
    >
      <Button
        v-for="mode in ['standard', 'inline'] as const"
        :key="mode"
        variant="ghost"
        size="sm"
        class="h-7 capitalize aria-pressed:bg-background aria-pressed:shadow-sm"
        :aria-pressed="filterMode === mode"
        @click="changeFilterMode(mode)"
      >
        {{ mode }} Filters
      </Button>
    </div>

    <DataTableRoot
      v-model:pagination="pagination"
      v-model:sorting="sorting"
      v-model:column-filters="columnFilters"
      v-model:global-filter="globalFilter"
      v-model:column-visibility="columnVisibility"
      v-model:column-pinning="columnPinning"
      :data="products"
      :columns="columns"
    >
      <template #header="{ column }">
        <DataTableColumnHeader>
          <DataTableColumnTitle />
          <DataTableColumnSortMenu />
          <DataTableColumnFacetedFilterMenu
            v-if="['category', 'brand', 'inStock'].includes(column.id)"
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
      <DataTableToolbarSection class="w-full flex-col justify-between gap-2">
        <DataTableToolbarSection class="px-0">
          <DataTableSearchFilter placeholder="Search products..." />
          <DataTableViewMenu />
        </DataTableToolbarSection>
        <DataTableToolbarSection class="px-0">
          <DataTableInlineFilter v-if="filterMode === 'inline'" />
          <template v-else>
            <DataTableSortMenu class="ml-auto" />
            <DataTableFilterMenu />
          </template>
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
      <DataTablePagination />
      <TableStateCard @reset="modeInUrl = ''">
        <dt>Filter mode:</dt>
        <dd>{{ filterMode }}</dd>
        <dt>Address length:</dt>
        <dd>{{ urlQuery.length }} characters</dd>
      </TableStateCard>
    </DataTableRoot>
    <UrlCard :query="urlQuery" />
  </div>
</template>
