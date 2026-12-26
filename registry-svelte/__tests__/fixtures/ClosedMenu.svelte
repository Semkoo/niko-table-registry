<script lang="ts">
  /** The only piece that sorts is in a menu nobody has opened. */
  import DataTableColumnActions from "#lib/components/niko-table/components/data-table-column-actions.svelte"
  import DataTableColumnSortOptions from "#lib/components/niko-table/components/data-table-column-sort-options.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import { columns, people } from "../helpers"
</script>

<DataTableRoot
  data={people(3)}
  {columns}
  initialState={{ sorting: [{ id: "name", desc: true }] }}
>
  {#snippet header()}
    <DataTableColumnActions>
      <DataTableColumnSortOptions />
    </DataTableColumnActions>
  {/snippet}
  <DataTable>
    <DataTableHeader />
    <DataTableBody />
  </DataTable>
</DataTableRoot>
