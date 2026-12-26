<script lang="ts" module>
  export type Row = Record<"id" | "a" | "b" | "c" | "d", string>
  export const four: DataTableColumns<Row> = (
    ["a", "b", "c", "d"] as const
  ).map(id => ({ accessorKey: id, header: id }))
</script>

<script lang="ts">
  /** Headers to drag. */
  import type { ComponentProps } from "svelte"
  import DataTableColumnDndProvider from "#lib/components/niko-table/components/data-table-column-dnd-provider.svelte"
  import DataTableColumnResize from "#lib/components/niko-table/components/data-table-column-resize.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import { createTable } from "@tanstack/svelte-table"
  import { features } from "#lib/components/niko-table/lib/data-table-features.js"
  import type {
    DataTableColumns,
    DataTableInstance,
  } from "#lib/components/niko-table/types.js"
  import Capture from "./Capture.svelte"
  import DragManager from "./DragManager.svelte"
  import Grab from "./Grab.svelte"

  let {
    root = {},
    start = [],
    isBound = true,
    isGiven = false,
    onTable,
    onOrder,
  }: {
    root?: Partial<ComponentProps<typeof DataTableRoot<Row>>>
    start?: string[]
    isBound?: boolean
    /** A table of the page's own. */
    isGiven?: boolean
    onTable?: ComponentProps<typeof Grab<Row>>["onTable"]
    onOrder?: (order: string[]) => void
  } = $props()

  // svelte-ignore state_referenced_locally
  let columnOrder = $state(start)
  const data = [{ id: "1", a: "a", b: "b", c: "c", d: "d" }]
  // svelte-ignore state_referenced_locally
  const given = isGiven
    ? (createTable({ features, data, columns: four }) as DataTableInstance<Row>)
    : undefined
</script>

{#snippet table()}
  <Capture />
  <Grab {onTable} />
  <DataTableColumnResize />
  <DataTableColumnDndProvider>
    <DragManager />
    <DataTable><DataTableHeader /><DataTableBody /></DataTable>
  </DataTableColumnDndProvider>
{/snippet}

{#if isBound}
  <DataTableRoot
    bind:columnOrder
    onColumnOrderChange={onOrder}
    {data}
    columns={four}
    {...root}
  >
    {@render table()}
  </DataTableRoot>
{:else}
  <DataTableRoot table={given} {data} columns={four} {...root}>
    {@render table()}
  </DataTableRoot>
{/if}
