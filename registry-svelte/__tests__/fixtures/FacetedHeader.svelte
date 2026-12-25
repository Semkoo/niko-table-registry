<script lang="ts">
  import type { ComponentProps } from "svelte"
  import DataTableColumnActions from "#lib/components/niko-table/components/DataTableColumnActions.svelte"
  import DataTableColumnFacetedFilterMenu from "#lib/components/niko-table/components/DataTableColumnFacetedFilterMenu.svelte"
  import DataTableColumnFacetedFilterOptions from "#lib/components/niko-table/components/DataTableColumnFacetedFilterOptions.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/DataTableColumnHeader.svelte"
  import DataTableColumnHideMenu from "#lib/components/niko-table/components/DataTableColumnHideMenu.svelte"
  import DataTableColumnHideOptions from "#lib/components/niko-table/components/DataTableColumnHideOptions.svelte"
  import DataTableColumnSortOptions from "#lib/components/niko-table/components/DataTableColumnSortOptions.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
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
