<script lang="ts">
  /** Pieces inside components of the page's own. */
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import { columns, type Person } from "../helpers"
  import WrappedBar from "./WrappedBar.svelte"
  import WrappedTable from "./WrappedTable.svelte"

  let { data }: { data: Person[] } = $props()
</script>

<DataTableRoot {data} {columns}>
  <WrappedTable />
  <WrappedBar />
</DataTableRoot>
