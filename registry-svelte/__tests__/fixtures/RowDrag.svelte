<script lang="ts">
  /** Rows to drag, in a plain or a long table. */
  import type { ComponentProps } from "svelte"
  import DataTableRowDndProvider from "#lib/components/niko-table/components/data-table-row-dnd-provider.svelte"
  import DataTableRowDragHandle from "#lib/components/niko-table/components/data-table-row-drag-handle.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/data-table-virtualized-body.svelte"
  import { columns, people, type Person } from "../helpers"
  import Capture from "./Capture.svelte"
  import DragManager from "./DragManager.svelte"
  import Marker from "./Marker.svelte"

  let {
    root = {},
    start = people(4),
    onReorder,
    isLong = false,
    api,
  }: {
    root?: Partial<ComponentProps<typeof DataTableRoot<Person>>>
    start?: Person[]
    onReorder?: ComponentProps<
      typeof DataTableRowDndProvider<Person>
    >["onReorder"]
    isLong?: boolean
    /** Gives the test the rows, and what it can change while a row is dragged. */
    api?: {
      data: Person[]
      hasHandles: boolean
      isShown: boolean
      hasTable: boolean
    }
  } = $props()

  // svelte-ignore state_referenced_locally
  let data = $state(start)
  let hasHandles = $state(true)
  let isShown = $state(true)
  let hasTable = $state(true)
  // svelte-ignore state_referenced_locally
  if (api)
    Object.defineProperties(api, {
      data: { get: () => $state.snapshot(data), set: next => (data = next) },
      hasHandles: { get: () => hasHandles, set: next => (hasHandles = next) },
      hasTable: { get: () => hasTable, set: next => (hasTable = next) },
      isShown: { get: () => isShown, set: next => (isShown = next) },
    })
</script>

<DataTableRoot {data} {columns} {...root}>
  {#snippet nameCell({ row })}
    {row.original.name}{#if hasHandles}<DataTableRowDragHandle />{/if}
  {/snippet}
  {#snippet expandedRow({ row })}About {row.original.name}{/snippet}
  <Capture />
  <Marker needs={{ enableSorting: true, enableFilters: true }} />
  {#if isShown}
    <DataTableRowDndProvider bind:data {onReorder}>
      <DragManager />
      {#if hasTable}<DataTable>
          <DataTableHeader />
          {#if isLong}
            <DataTableVirtualizedBody
              estimateSize={40}
              fixedRowHeight
              overscan={2}
            />
          {:else}
            <DataTableBody />
          {/if}
        </DataTable>{/if}
    </DataTableRowDndProvider>
  {/if}
</DataTableRoot>
