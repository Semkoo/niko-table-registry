<script lang="ts">
  /** The only piece that sorts is in a menu nobody has opened. */
  import DataTableColumnActions from "#lib/components/niko-table/components/DataTableColumnActions.svelte"
  import DataTableColumnSortOptions from "#lib/components/niko-table/components/DataTableColumnSortOptions.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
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
