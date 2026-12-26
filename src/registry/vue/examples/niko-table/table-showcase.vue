<script setup lang="ts">
/** The table of the Vue home page, with switches to try it in many ways. */
import { computed, ref, shallowRef } from "vue"
import DataTableClearFilter from "@/components/niko-table/components/DataTableClearFilter.vue"
import DataTableDateFilter from "@/components/niko-table/components/DataTableDateFilter.vue"
import DataTableFacetedFilter from "@/components/niko-table/components/DataTableFacetedFilter.vue"
import DataTableFilterMenu from "@/components/niko-table/components/DataTableFilterMenu.vue"
import DataTableInlineFilter from "@/components/niko-table/components/DataTableInlineFilter.vue"
import DataTableSliderFilter from "@/components/niko-table/components/DataTableSliderFilter.vue"
import { Button } from "@/components/ui/button"
import FilterModes from "./showcase/FilterModes.vue"
import ProductTable from "./showcase/ProductTable.vue"
import Segmented from "./showcase/Segmented.vue"
import SegmentedItem from "./showcase/SegmentedItem.vue"
import { inStockOptions, makeProducts } from "./showcase/products"
import type { FilterMode } from "./showcase/segmented"

const ROW_COUNTS = [500, 10_000, 100_000, 500_000, 1_000_000]
const compact = new Intl.NumberFormat("en-US", { notation: "compact" })

const source = ref<"server" | "client">("server")
const filters = ref<FilterMode>("menu")
// Shallow: Vue would watch every field of a million rows.
const rows = shallowRef(makeProducts(500))
const count = computed(() => rows.value.length.toLocaleString("en-US"))
const buildMs = ref<number>()

function regenerate(count: number) {
  const start = performance.now()
  rows.value = makeProducts(count)
  buildMs.value = Math.round(performance.now() - start)
}

// From a server the table holds one page, so it cannot count the options.
const counts = computed(() => ({
  showCounts: source.value === "client",
  dynamicCounts: source.value === "client",
}))
</script>

<template>
  <div class="w-full min-w-0 space-y-4">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Segmented v-model="source" label="Data">
        <SegmentedItem value="server">Server-side</SegmentedItem>
        <SegmentedItem value="client">Client-side</SegmentedItem>
      </Segmented>
      <FilterModes v-model="filters" />
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-sm text-muted-foreground">Stress test:</span>
      <Button
        v-for="option in ROW_COUNTS"
        :key="option"
        size="sm"
        :variant="option === rows.length ? 'default' : 'outline'"
        @click="regenerate(option)"
      >
        {{ compact.format(option) }} rows
      </Button>
      <span
        v-if="buildMs !== undefined"
        class="text-xs text-muted-foreground tabular-nums"
      >
        built {{ count }} rows in {{ buildMs }}ms
      </span>
    </div>
    <p class="text-sm text-muted-foreground" aria-live="polite">
      <template v-if="source === 'server'">
        The table holds one page of the {{ count }} rows. Each sort, filter and
        page change asks the server (mocked in your browser).
      </template>
      <template v-else>
        All {{ count }} rows are in the browser. Sorting, filtering and paging
        happen right here.
      </template>
    </p>

    <!-- Other rows are another table. Another filter style is not: each one
         reads the filters that are on. -->
    <ProductTable
      :key="`${source}-${rows.length}`"
      :rows="rows"
      :source="source"
    >
      <template v-if="filters === 'faceted'">
        <DataTableFacetedFilter
          accessor-key="category"
          multiple
          v-bind="counts"
        />
        <DataTableFacetedFilter accessor-key="brand" multiple v-bind="counts" />
        <!-- "No" stays in the list after a pick of "Yes". -->
        <DataTableFacetedFilter
          accessor-key="inStock"
          :options="inStockOptions"
          :limit-to-filtered-rows="false"
          v-bind="counts"
        />
        <DataTableSliderFilter accessor-key="price" />
        <DataTableDateFilter accessor-key="releaseDate" multiple />
        <DataTableClearFilter />
      </template>
      <DataTableFilterMenu v-else-if="filters === 'menu'" v-bind="counts" />
      <DataTableInlineFilter
        v-else
        class="order-last basis-full p-0"
        v-bind="counts"
      />
    </ProductTable>
  </div>
</template>
