<script lang="ts">
  /** Cells and headers drawn by the root's snippets. */
  import type { ComponentProps } from "svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import type { Person } from "../helpers"

  let { root }: { root: ComponentProps<typeof DataTableRoot<Person>> } =
    $props()
  let unit = $state("years")
</script>

<DataTableRoot {...root}>
  {#snippet ageCell({ row })}<b>{row.original.age} {unit}</b>{/snippet}
  {#snippet ageHeader({ column })}<i>How old ({column.id})</i>{/snippet}
  <DataTable>
    <DataTableHeader />
    <DataTableBody />
  </DataTable>
</DataTableRoot>
<button type="button" onclick={() => (unit = "yrs")}>short</button>
