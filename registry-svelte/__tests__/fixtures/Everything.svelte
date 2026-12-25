<script lang="ts">
  /** The shared parts of a table, all at once. */
  import DataTableColumnResize from "#lib/components/niko-table/components/DataTableColumnResize.svelte"
  import DataTableGroupedRows from "#lib/components/niko-table/components/DataTableGroupedRows.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/DataTableRowContextMenuSlot.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/DataTableEmptyBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import DataTableSkeleton from "#lib/components/niko-table/core/DataTableSkeleton.svelte"
  import { columns, type Person } from "../helpers"
  import Capture from "./Capture.svelte"
  import PersonMenu from "./PersonMenu.svelte"
  import RootApi from "./RootApi.svelte"

  let { data, isLoading }: { data: Person[]; isLoading?: boolean } = $props()
</script>

<DataTableRoot
  {data}
  {columns}
  {isLoading}
  initialState={{ columnPinning: { start: ["name"], end: [] } }}
>
  {#snippet expandedRow({ row })}Details of {row.id}{/snippet}
  <Capture />
  <RootApi />
  <DataTableColumnResize />
  <DataTable>
    <DataTableHeader />
    <DataTableBody onRowClick={() => {}}>
      <DataTableEmptyBody>Nothing yet</DataTableEmptyBody>
      <DataTableSkeleton />
      <DataTableGroupedRows />
      <DataTableRowContextMenuSlot><PersonMenu /></DataTableRowContextMenuSlot>
    </DataTableBody>
  </DataTable>
</DataTableRoot>
