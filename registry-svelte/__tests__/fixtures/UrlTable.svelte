<script lang="ts">
  /** A table on an address that the server knows, as with a router. */
  import DataTableColumnFacetedFilterMenu from "#lib/components/niko-table/components/DataTableColumnFacetedFilterMenu.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/DataTableColumnHeader.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/DataTableColumnSortMenu.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/DataTableColumnTitle.svelte"
  import DataTableFilterMenu from "#lib/components/niko-table/components/DataTableFilterMenu.svelte"
  import DataTablePagination from "#lib/components/niko-table/components/DataTablePagination.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/DataTableSearchFilter.svelte"
  import DataTableSortMenu from "#lib/components/niko-table/components/DataTableSortMenu.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import {
    columnIds,
    columns,
    products,
  } from "../../../src/registry/svelte/examples/niko-table/shared/products"
  import { useUrlTableState } from "../../../src/registry/svelte/examples/niko-table/shared/use-url-table-state.svelte"

  let { search }: { search: string } = $props()

  // svelte-ignore state_referenced_locally
  let current = $state.raw(search)
  const {
    pagination,
    sorting,
    columnFilters,
    globalFilter,
    columnVisibility,
    columnPinning,
  } = useUrlTableState(
    {
      get current() {
        return current
      },
      set current(next) {
        current = next
      },
    },
    columnIds,
  )
</script>

<DataTableRoot
  data={products}
  {columns}
  bind:pagination={pagination.current}
  bind:sorting={sorting.current}
  bind:columnFilters={columnFilters.current}
  bind:globalFilter={globalFilter.current}
  bind:columnVisibility={columnVisibility.current}
  bind:columnPinning={columnPinning.current}
>
  {#snippet header()}
    <DataTableColumnHeader>
      <DataTableColumnTitle />
      <DataTableColumnSortMenu />
      <DataTableColumnFacetedFilterMenu />
    </DataTableColumnHeader>
  {/snippet}
  <DataTableSearchFilter />
  <DataTableSortMenu />
  <DataTableFilterMenu />
  <DataTable><DataTableHeader /><DataTableBody /></DataTable>
  <DataTablePagination />
</DataTableRoot>
