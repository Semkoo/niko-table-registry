<script lang="ts">
  /** Snippets over a column's own `cell` and `header`, and a nested key. */
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"

  type Place = { id: string; user: { city: string } }
  const data: Place[] = [{ id: "1", user: { city: "Oslo" } }]
  const columns: DataTableColumns<Place> = [
    { id: "own", header: () => "own", cell: () => "own" },
    { accessorKey: "user.city", header: "City" },
  ]
</script>

<DataTableRoot {data} {columns}>
  {#snippet ownHeader()}snippet{/snippet}
  {#snippet ownCell()}snippet{/snippet}
  {#snippet user_cityCell({ getValue })}{getValue()}!{/snippet}
  <DataTable>
    <DataTableHeader />
    <DataTableBody />
  </DataTable>
</DataTableRoot>
