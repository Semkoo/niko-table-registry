<script lang="ts">
  /** The grid of the Svelte home page, with a switch between the filter styles. */
  import DataTableClearFilter from "#lib/components/niko-table/components/data-table-clear-filter.svelte"
  import DataTableFacetedFilter from "#lib/components/niko-table/components/data-table-faceted-filter.svelte"
  import DataTableFilterMenu from "#lib/components/niko-table/components/data-table-filter-menu.svelte"
  import DataTableInlineFilter from "#lib/components/niko-table/components/data-table-inline-filter.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/data-table-search-filter.svelte"
  import DataTableSortMenu from "#lib/components/niko-table/components/data-table-sort-menu.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/data-table-toolbar-section.svelte"
  import SchedulesGrid from "./grid-all-features/schedules-grid.svelte"
  import FilterModes from "./showcase/filter-modes.svelte"
  import type { FilterMode } from "./showcase/segmented.js"

  let filters = $state<FilterMode>("menu")
</script>

<div class="w-full min-w-0 space-y-4">
  <FilterModes bind:mode={filters} />
  <SchedulesGrid>
    {#snippet toolbar()}
      <DataTableToolbarSection class="flex-wrap px-0">
        <DataTableSearchFilter
          placeholder="Search rows..."
          class="max-sm:basis-full"
        />
        {#if filters === "faceted"}
          <DataTableFacetedFilter accessorKey="homeTeam" multiple />
          <DataTableFacetedFilter accessorKey="status" multiple />
          <DataTableClearFilter />
        {:else if filters === "menu"}
          <DataTableFilterMenu />
        {:else}
          <DataTableInlineFilter class="order-last basis-full p-0" />
        {/if}
        <DataTableSortMenu class="ml-auto" />
      </DataTableToolbarSection>
    {/snippet}
  </SchedulesGrid>
</div>
