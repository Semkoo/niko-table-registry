<script lang="ts">
  import type { ComponentProps } from "svelte"
  import DataTableColumnActions from "#lib/components/niko-table/components/data-table-column-actions.svelte"
  import DataTableColumnFacetedFilterMenu from "#lib/components/niko-table/components/data-table-column-faceted-filter-menu.svelte"
  import DataTableColumnFacetedFilterOptions from "#lib/components/niko-table/components/data-table-column-faceted-filter-options.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnHideMenu from "#lib/components/niko-table/components/data-table-column-hide-menu.svelte"
  import DataTableColumnHideOptions from "#lib/components/niko-table/components/data-table-column-hide-options.svelte"
  import DataTableColumnSortOptions from "#lib/components/niko-table/components/data-table-column-sort-options.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import type { Person } from "../helpers"
  import Capture from "./Capture.svelte"

  let {
    menu,
    columns = [{ accessorKey: "name" }],
  }: {
    /** The funnel's props. Without it: one menu for all actions. */
    menu?: ComponentProps<typeof DataTableColumnFacetedFilterMenu>
    columns?: DataTableColumns<Person>
  } = $props()

  const data: Person[] = ["Ann", "Bob", "Bob"].map((name, i) => ({
    id: `${i}`,
    name,
    age: 30 + i,
  }))
</script>

<DataTableRoot {data} {columns}>
  {#snippet header()}
    <DataTableColumnHeader>
      {#if menu}
        <DataTableColumnFacetedFilterMenu {...menu} />
        <DataTableColumnHideMenu />
      {:else}
        <DataTableColumnActions>
          <DataTableColumnSortOptions />
          <DataTableColumnFacetedFilterOptions />
          <DataTableColumnHideOptions />
        </DataTableColumnActions>
      {/if}
    </DataTableColumnHeader>
  {/snippet}
  <Capture />
  <DataTable>
    <DataTableHeader />
    <DataTableBody />
  </DataTable>
</DataTableRoot>
