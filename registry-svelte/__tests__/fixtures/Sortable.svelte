<script lang="ts">
  /** Every header has a sort menu, or one menu for all its actions. */
  import type { ComponentProps } from "svelte"
  import DataTableColumnActions from "#lib/components/niko-table/components/data-table-column-actions.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/data-table-column-sort-menu.svelte"
  import DataTableColumnSortOptions from "#lib/components/niko-table/components/data-table-column-sort-options.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTableSortHint from "#lib/components/niko-table/components/data-table-sort-hint.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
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
