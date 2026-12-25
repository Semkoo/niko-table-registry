<script lang="ts">
  /** The search box where most pages have it, with a text to start with. */
  import DataTableSearchFilter from "#lib/components/niko-table/components/DataTableSearchFilter.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import { columns, people } from "../helpers"

  let search = $state("Person 03")
</script>

<DataTableRoot data={people(5)} {columns}>
  <DataTableSearchFilter bind:value={search} />
  <DataTable><DataTableBody /></DataTable>
</DataTableRoot>
