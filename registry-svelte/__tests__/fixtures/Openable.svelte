<script lang="ts">
  /** Only the `expandedRow` snippet: no rule, no column to open with. */
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import type { DataTableInitialState } from "#lib/components/niko-table/types.js"
  import { columns, people } from "../helpers"
  import Capture from "./Capture.svelte"

  let { initialState }: { initialState?: DataTableInitialState } = $props()
</script>

<DataTableRoot data={people(2)} {columns} {initialState}>
  {#snippet expandedRow({ row })}{row.id}{/snippet}
  <Capture />
  <DataTable><DataTableBody /></DataTable>
</DataTableRoot>
