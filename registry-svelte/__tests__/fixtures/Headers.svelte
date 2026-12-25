<script lang="ts">
  import type { ComponentProps } from "svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import type { Person } from "../helpers"

  let { root }: { root: ComponentProps<typeof DataTableRoot<Person>> } =
    $props()
</script>

<DataTableRoot {...root}>
  {#snippet header({ column })}[{column.id}]{/snippet}
  <DataTable>
    <DataTableHeader />
    <DataTableBody />
  </DataTable>
</DataTableRoot>
