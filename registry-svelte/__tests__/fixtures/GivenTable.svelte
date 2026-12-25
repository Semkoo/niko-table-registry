<script lang="ts">
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import type { DataTableInstance } from "#lib/components/niko-table/types.js"
  import type { Person } from "../helpers"

  let { table }: { table: DataTableInstance<Person> } = $props()
</script>

<DataTableRoot {table}>
  <DataTable><DataTableBody /></DataTable>
</DataTableRoot>
