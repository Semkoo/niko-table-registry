<script lang="ts">
  /** Every header has a sort menu, or one menu for all its actions. */
  import type { ComponentProps } from "svelte"
  import DataTableColumnActions from "#lib/components/niko-table/components/DataTableColumnActions.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/DataTableColumnHeader.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/DataTableColumnSortMenu.svelte"
  import DataTableColumnSortOptions from "#lib/components/niko-table/components/DataTableColumnSortOptions.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/DataTableColumnTitle.svelte"
  import DataTableSortHint from "#lib/components/niko-table/components/DataTableSortHint.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import type { Person } from "../helpers"
  import Capture from "./Capture.svelte"

  let {
    root,
    title,
    withActions = false,
  }: {
    root: ComponentProps<typeof DataTableRoot<Person>>
    title?: string
    withActions?: boolean
  } = $props()
</script>

<DataTableRoot {...root}>
  {#snippet header()}
    <DataTableColumnHeader>
      <DataTableColumnTitle {title} />
      {#if withActions}
        <DataTableColumnActions>
          <DataTableColumnSortOptions />
        </DataTableColumnActions>
      {:else}
        <DataTableColumnSortMenu />
      {/if}
    </DataTableColumnHeader>
  {/snippet}
  <Capture />
  <DataTableSortHint />
  <DataTable>
    <DataTableHeader />
    <DataTableBody />
  </DataTable>
</DataTableRoot>
