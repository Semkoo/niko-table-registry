<script lang="ts">
  /** Columns with sizes, which can be resized. */
  import type { ColumnSizingState } from "@tanstack/svelte-table"
  import DataTableColumnAutoFit from "#lib/components/niko-table/components/DataTableColumnAutoFit.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/DataTableColumnHeader.svelte"
  import DataTableColumnResize from "#lib/components/niko-table/components/DataTableColumnResize.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/DataTableColumnTitle.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { people, type Person } from "../helpers"
  import Capture from "./Capture.svelte"

  let {
    columns,
    sizing,
    withTitles = false,
    withAutoFit = false,
    onSizes,
  }: {
    columns: DataTableColumns<Person>
    sizing: { value: ColumnSizingState }
    /** The headers are drawn by a snippet. */
    withTitles?: boolean
    withAutoFit?: boolean
    onSizes?: (sizes: ColumnSizingState) => void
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
  onColumnSizingChange={onSizes}
>
  <Capture />
  <DataTable><DataTableHeader /><DataTableBody /></DataTable>
  <!-- After the header: its columns are made before this is known. -->
  <DataTableColumnResize />
  {#if withAutoFit}<DataTableColumnAutoFit />{/if}
</DataTableRoot>
