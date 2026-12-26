<script setup lang="ts">
/** The grid of the Vue home page, with a switch between the filter styles. */
import { ref } from "vue"
import DataTableClearFilter from "@/components/niko-table/components/DataTableClearFilter.vue"
import DataTableFacetedFilter from "@/components/niko-table/components/DataTableFacetedFilter.vue"
import DataTableFilterMenu from "@/components/niko-table/components/DataTableFilterMenu.vue"
import DataTableInlineFilter from "@/components/niko-table/components/DataTableInlineFilter.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableSortMenu from "@/components/niko-table/components/DataTableSortMenu.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import SchedulesGrid from "./grid-all-features/SchedulesGrid.vue"
import FilterModes from "./showcase/FilterModes.vue"
import type { FilterMode } from "./showcase/segmented"

const filters = ref<FilterMode>("menu")
</script>

<template>
  <div class="w-full min-w-0 space-y-4">
    <FilterModes v-model="filters" />
    <SchedulesGrid>
      <template #toolbar>
        <DataTableToolbarSection class="flex-wrap px-0">
          <DataTableSearchFilter
            placeholder="Search rows..."
            class="max-sm:basis-full"
          />
          <template v-if="filters === 'faceted'">
            <DataTableFacetedFilter accessor-key="homeTeam" multiple />
            <DataTableFacetedFilter accessor-key="status" multiple />
            <DataTableClearFilter />
          </template>
          <DataTableFilterMenu v-else-if="filters === 'menu'" />
          <DataTableInlineFilter v-else class="order-last basis-full p-0" />
          <DataTableSortMenu class="ml-auto" />
        </DataTableToolbarSection>
      </template>
    </SchedulesGrid>
  </div>
</template>
