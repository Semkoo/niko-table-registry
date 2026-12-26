<script lang="ts">
  /** The shared parts of a table, all at once. */
  import DataTableColumnResize from "#lib/components/niko-table/components/data-table-column-resize.svelte"
  import DataTableGroupedRows from "#lib/components/niko-table/components/data-table-grouped-rows.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/data-table-row-context-menu-slot.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableSkeleton from "#lib/components/niko-table/core/data-table-skeleton.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/data-table-virtualized-body.svelte"
  import { columns, type Person } from "../helpers"
  import Capture from "./Capture.svelte"
  import PersonMenu from "./PersonMenu.svelte"
  import RootApi from "./RootApi.svelte"

  let {
    data,
    isLoading,
    isVirtual,
  }: { data: Person[]; isLoading?: boolean; isVirtual?: boolean } = $props()

  const Body = $derived(isVirtual ? DataTableVirtualizedBody : DataTableBody)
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
    <Body onRowClick={() => {}}>
      <DataTableEmptyBody>Nothing yet</DataTableEmptyBody>
      <DataTableSkeleton />
      <DataTableGroupedRows />
      <DataTableRowContextMenuSlot><PersonMenu /></DataTableRowContextMenuSlot>
    </Body>
  </DataTable>
</DataTableRoot>
