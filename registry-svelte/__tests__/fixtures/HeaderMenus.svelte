<script lang="ts">
  /** Pinning and grouping, chosen in each column's header. */
  import type {
    ColumnPinningState,
    GroupingState,
  } from "@tanstack/svelte-table"
  import DataTableColumnActions from "#lib/components/niko-table/components/DataTableColumnActions.svelte"
  import DataTableColumnGroupMenu from "#lib/components/niko-table/components/DataTableColumnGroupMenu.svelte"
  import DataTableColumnGroupOptions from "#lib/components/niko-table/components/DataTableColumnGroupOptions.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/DataTableColumnHeader.svelte"
  import DataTableColumnPinMenu from "#lib/components/niko-table/components/DataTableColumnPinMenu.svelte"
  import DataTableColumnPinOptions from "#lib/components/niko-table/components/DataTableColumnPinOptions.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { box } from "../state.svelte"
  import type { Person } from "../helpers"
  import Capture from "./Capture.svelte"

  const noPins = box<ColumnPinningState>({ start: [], end: [] })
  const noGroups = box<GroupingState>([])
  let {
    data,
    columns,
    pinning = noPins,
    grouping = noGroups,
    draw,
  }: {
    data: Person[]
    columns: DataTableColumns<Person>
    pinning?: { value: ColumnPinningState }
    grouping?: { value: GroupingState }
    /** Buttons of their own, or choices in one menu. */
    draw?: "buttons" | "actions"
  } = $props()
</script>

{#snippet menus()}
  <DataTableColumnHeader>
    {#if draw === "buttons"}
      <DataTableColumnPinMenu />
      <DataTableColumnGroupMenu />
    {:else}
      <DataTableColumnActions>
        <DataTableColumnPinOptions />
        <DataTableColumnGroupOptions />
      </DataTableColumnActions>
    {/if}
  </DataTableColumnHeader>
{/snippet}

<DataTableRoot
  bind:columnPinning={pinning.value}
  bind:grouping={grouping.value}
  {data}
  {columns}
  header={draw && menus}
>
  <Capture />
  <DataTable><DataTableHeader /><DataTableBody /></DataTable>
</DataTableRoot>
