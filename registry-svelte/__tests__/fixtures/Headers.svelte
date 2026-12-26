<script lang="ts">
  import type { ComponentProps } from "svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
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
