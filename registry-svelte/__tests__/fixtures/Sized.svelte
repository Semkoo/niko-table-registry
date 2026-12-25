<script lang="ts">
  /** Columns with sizes, which can be resized. */
  import type { ColumnSizingState } from "@tanstack/svelte-table"
  import DataTableColumnHeader from "#lib/components/niko-table/components/DataTableColumnHeader.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/DataTableColumnTitle.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { people, type Person } from "../helpers"
  import Marker from "./Marker.svelte"

  let {
    columns,
    sizing,
    withTitles = false,
  }: {
    columns: DataTableColumns<Person>
    sizing: { value: ColumnSizingState }
    /** The headers are drawn by a snippet. */
    withTitles?: boolean
  } = $props()
</script>

{#snippet titles()}
  <DataTableColumnHeader><DataTableColumnTitle /></DataTableColumnHeader>
{/snippet}

<DataTableRoot
  bind:columnSizing={sizing.value}
  data={people(3)}
  {columns}
  header={withTitles ? titles : undefined}
>
  <DataTable><DataTableHeader /><DataTableBody /></DataTable>
  <!-- After the header: its columns are made before this is known. -->
  <Marker needs={{ enableColumnResizing: true }} />
</DataTableRoot>
