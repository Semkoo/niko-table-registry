<script lang="ts">
  /** Columns with sizes, which can be resized. */
  import type { ColumnSizingState } from "@tanstack/svelte-table"
  import DataTableColumnAutoFit from "#lib/components/niko-table/components/data-table-column-auto-fit.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnResize from "#lib/components/niko-table/components/data-table-column-resize.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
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
