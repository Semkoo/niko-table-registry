<script lang="ts">
  /** A table that draws only the rows in view, with what else a body can hold. */
  import type { ComponentProps } from "svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/DataTableEmptyMessage.svelte"
  import DataTableGroupedRows from "#lib/components/niko-table/components/DataTableGroupedRows.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/DataTableRowContextMenuSlot.svelte"
  import type { FeatureRequirements } from "#lib/components/niko-table/config/feature-detection.js"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/DataTableEmptyBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import DataTableSkeleton from "#lib/components/niko-table/core/DataTableSkeleton.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/DataTableVirtualizedBody.svelte"
  import type { Person } from "../helpers"
  import Capture from "./Capture.svelte"
  import Marker from "./Marker.svelte"

  let {
    root,
    body = {},
    needs,
    isGrouped = false,
    hasMenu = false,
    hasBody = true,
  }: {
    root: ComponentProps<typeof DataTableRoot<Person>>
    body?: ComponentProps<typeof DataTableVirtualizedBody<Person>>
    needs?: FeatureRequirements
    isGrouped?: boolean
    hasMenu?: boolean
    hasBody?: boolean
  } = $props()
</script>

<DataTableRoot {...root}>
  {#snippet expandedRow({ row })}About {row.original.name}{/snippet}
  <Capture />
  <DataTable height={400}>
    <DataTableHeader />
    {#if hasBody}
      <DataTableVirtualizedBody estimateSize={40} {...body}>
        <DataTableSkeleton />
        <DataTableEmptyBody>
          <DataTableEmptyMessage>Nothing here</DataTableEmptyMessage>
        </DataTableEmptyBody>
        {#if isGrouped}<DataTableGroupedRows />{/if}
        {#if hasMenu}
          <DataTableRowContextMenuSlot>Actions</DataTableRowContextMenuSlot>
        {/if}
      </DataTableVirtualizedBody>
    {/if}
  </DataTable>
  {#if needs}<Marker {needs} />{/if}
</DataTableRoot>
