<script lang="ts">
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import type { DataTableInstance } from "#lib/components/niko-table/types.js"
  import type { Person } from "../helpers"

  let { table }: { table: DataTableInstance<Person> } = $props()
</script>

<DataTableRoot {table}>
  <DataTable><DataTableBody /></DataTable>
</DataTableRoot>
